use super::game;
use crate::core::*;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

const KEEP: usize = 1000;
const MAX_LOG: u64 = 1 << 20;
const TAIL: u64 = 2 << 20;

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Level {
    Info,
    Warning,
    Error,
    Debug,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogEntry {
    /// Unix seconds in the app log, seconds since start in the game log
    #[serde(default)]
    timestamp: f64,
    level: Level,
    message: String,
    #[serde(default)]
    details: Option<String>,
}

fn file() -> Res<PathBuf> {
    Ok(data_dir()?.join("activity.log"))
}

fn add(level: Level, message: String, details: Option<String>) {
    // Never writes into the real log from unit tests
    if cfg!(test) {
        return;
    }
    let _ = (|| -> Res<()> {
        let path = file()?;
        if fs::metadata(&path).is_ok_and(|m| m.len() > MAX_LOG) {
            let text = fs::read_to_string(&path).map_err(err)?;
            let lines: Vec<&str> = text.lines().collect();
            write_atomic(&path, (lines[lines.len().saturating_sub(KEEP)..].join("\n") + "\n").as_bytes())?;
        }
        let entry = LogEntry { timestamp: now() as f64, level, message, details };
        let mut f = fs::OpenOptions::new().create(true).append(true).open(path).map_err(err)?;
        writeln!(f, "{}", serde_json::to_string(&entry).map_err(err)?).map_err(err)
    })();
}

pub fn info(message: impl Into<String>) {
    add(Level::Info, message.into(), None);
}

pub fn error(message: impl Into<String>, details: &str) {
    add(Level::Error, message.into(), Some(details.into()));
}

#[tauri::command(async)]
pub fn get_app_log() -> Res<Vec<LogEntry>> {
    let text = match fs::read_to_string(file()?) {
        Ok(t) => t,
        Err(_) => return Ok(Vec::new()),
    };
    Ok(text.lines().rev().filter_map(|l| serde_json::from_str(l).ok()).take(KEEP).collect())
}

#[tauri::command(async)]
pub fn clear_app_log() -> Res<()> {
    fs::write(file()?, "").map_err(err)
}

/// Newest lines first. Only the end of the file is read, it can grow large.
#[tauri::command(async)]
pub fn get_game_log() -> Res<Vec<LogEntry>> {
    let Some(path) = game_log_path() else { return Ok(Vec::new()) };
    let text = read_tail(&path, TAIL)?;
    let mut entries: Vec<LogEntry> = Vec::new();
    for line in text.lines().filter(|l| !l.trim().is_empty()) {
        match parse_line(line) {
            Some(e) => entries.push(e),
            // stack traces continue the entry above
            None => match entries.last_mut() {
                Some(last) => last.details.get_or_insert_default().push_str(&format!("{line}\n")),
                None => entries.push(LogEntry { timestamp: 0.0, level: Level::Info, message: line.into(), details: None }),
            },
        }
    }
    entries.reverse();
    entries.truncate(3000);
    Ok(entries)
}

#[tauri::command(async)]
pub fn reveal_game_log() -> Res<()> {
    let path = game_log_path().ok_or("The game has not written a log yet")?;
    tauri_plugin_opener::reveal_item_in_dir(path).map_err(err)
}

fn game_log_path() -> Option<PathBuf> {
    let dir = game::user_dir().ok()?;
    ["beamng.log", "beamng.drive.log"].iter().map(|n| dir.join(n)).find(|p| p.is_file())
}

fn read_tail(path: &Path, max: u64) -> Res<String> {
    let mut f = fs::File::open(path).map_err(err)?;
    let len = f.metadata().map_err(err)?.len();
    let cut = len > max;
    if cut {
        f.seek(SeekFrom::End(-(max as i64))).map_err(err)?;
    }
    let mut bytes = Vec::new();
    f.take(max).read_to_end(&mut bytes).map_err(err)?;
    let text = String::from_utf8_lossy(&bytes).to_string();
    Ok(if cut { text.split_once('\n').map_or(String::new(), |(_, t)| t.to_string()) } else { text })
}

/// BeamNG writes `12.345|I|origin|message`
fn parse_line(line: &str) -> Option<LogEntry> {
    let mut parts = line.splitn(3, '|');
    let timestamp = parts.next()?.trim().parse().ok()?;
    let level = match parts.next()?.trim() {
        "E" | "F" => Level::Error,
        "W" => Level::Warning,
        "D" => Level::Debug,
        "I" => Level::Info,
        _ => return None,
    };
    let message = parts.next()?.trim().replacen('|', "  ", 1);
    Some(LogEntry { timestamp, level, message, details: None })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn takes_the_level_from_its_field_not_from_words() {
        let e = parse_line("12.5|I|GELua.core| 0 errors found").unwrap();
        assert_eq!((e.level, e.timestamp), (Level::Info, 12.5));
        assert_eq!(parse_line("1|E|x|boom").unwrap().level, Level::Error);
        assert!(parse_line("  at line 12 | of file").is_none());
    }
}
