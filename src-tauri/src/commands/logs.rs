use crate::models::{GameLogInfo, LogEntry, LogLevel, LogSource};
use std::fs;
use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

fn get_beamng_base_path() -> Option<PathBuf> {
    dirs::data_local_dir().map(|p| p.join("BeamNG").join("BeamNG.drive"))
}

fn get_beamlore_data_dir() -> Option<PathBuf> {
    dirs::data_local_dir().map(|p| p.join("beamlore"))
}

fn get_app_log_file() -> Option<PathBuf> {
    get_beamlore_data_dir().map(|p| p.join("activity.log"))
}

fn now_timestamp() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}

fn generate_log_id() -> String {
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};

    let mut hasher = DefaultHasher::new();
    now_timestamp().hash(&mut hasher);
    std::thread::current().id().hash(&mut hasher);
    format!("{:x}", hasher.finish())
}

#[tauri::command]
pub async fn get_app_logs(limit: Option<usize>) -> Result<Vec<LogEntry>, String> {
    let path = get_app_log_file().ok_or("Could not determine log file path")?;

    if !path.exists() {
        return Ok(Vec::new());
    }

    let file = fs::File::open(&path).map_err(|e| e.to_string())?;
    let reader = BufReader::new(file);
    let limit = limit.unwrap_or(500);

    let mut entries: Vec<LogEntry> = Vec::new();

    for line in reader.lines() {
        let line = line.map_err(|e| e.to_string())?;
        if let Ok(entry) = serde_json::from_str::<LogEntry>(&line) {
            entries.push(entry);
        }
    }

    entries.reverse();
    entries.truncate(limit);

    Ok(entries)
}

#[tauri::command]
pub async fn add_app_log(level: String, message: String, details: Option<String>) -> Result<LogEntry, String> {
    let dir = get_beamlore_data_dir().ok_or("Could not determine data directory")?;
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    }

    let path = get_app_log_file().ok_or("Could not determine log file path")?;

    let log_level = match level.to_lowercase().as_str() {
        "error" => LogLevel::Error,
        "warning" | "warn" => LogLevel::Warning,
        "debug" => LogLevel::Debug,
        _ => LogLevel::Info,
    };

    let entry = LogEntry {
        id: generate_log_id(),
        timestamp: now_timestamp(),
        level: log_level,
        source: LogSource::App,
        message,
        details,
    };

    let mut content = serde_json::to_string(&entry).map_err(|e| e.to_string())?;
    content.push('\n');

    fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .map_err(|e| e.to_string())?
        .write_all(content.as_bytes())
        .map_err(|e| e.to_string())?;

    Ok(entry)
}

use std::io::Write;

#[tauri::command]
pub async fn clear_app_logs() -> Result<(), String> {
    let path = get_app_log_file().ok_or("Could not determine log file path")?;

    if path.exists() {
        fs::write(&path, "").map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub async fn get_game_log_info(_version: String) -> Result<Option<GameLogInfo>, String> {
    let base_path = get_beamng_base_path().ok_or("BeamNG folder not found")?;
    let log_path = base_path.join("current").join("beamng.log");

    if !log_path.exists() {
        return Ok(None);
    }

    let metadata = fs::metadata(&log_path).map_err(|e| e.to_string())?;
    let last_modified = metadata
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);

    Ok(Some(GameLogInfo {
        path: log_path.to_string_lossy().to_string(),
        size: metadata.len(),
        last_modified,
    }))
}

#[tauri::command]
pub async fn get_game_logs(_version: String, limit: Option<usize>) -> Result<Vec<LogEntry>, String> {
    let base_path = get_beamng_base_path().ok_or("BeamNG folder not found")?;
    let log_path = base_path.join("current").join("beamng.log");

    if !log_path.exists() {
        return Ok(Vec::new());
    }

    let file = fs::File::open(&log_path).map_err(|e| e.to_string())?;
    let reader = BufReader::new(file);
    let limit = limit.unwrap_or(500);

    let mut entries: Vec<LogEntry> = Vec::new();
    let mut line_num = 0;

    for line in reader.lines() {
        let line = line.map_err(|e| e.to_string())?;
        line_num += 1;

        let (level, message) = parse_beamng_log_line(&line);

        entries.push(LogEntry {
            id: format!("game-current-{}", line_num),
            timestamp: 0, // BeamNG logs don't always have timestamps we can parse easily
            level,
            source: LogSource::Game,
            message,
            details: None,
        });
    }

    entries.reverse();
    entries.truncate(limit);

    Ok(entries)
}

/// Categorize log line by keywords
fn parse_beamng_log_line(line: &str) -> (LogLevel, String) {
    let lower = line.to_lowercase();

    let level = if lower.contains("error") || lower.contains("exception") || lower.contains("failed") {
        LogLevel::Error
    } else if lower.contains("warn") {
        LogLevel::Warning
    } else if lower.contains("debug") {
        LogLevel::Debug
    } else {
        LogLevel::Info
    };

    (level, line.to_string())
}

#[tauri::command]
pub async fn open_game_log(_version: String) -> Result<String, String> {
    let base_path = get_beamng_base_path().ok_or("BeamNG folder not found")?;
    let log_path = base_path.join("current").join("beamng.log");

    if !log_path.exists() {
        return Err("Log file not found".to_string());
    }

    Ok(log_path.to_string_lossy().to_string())
}
