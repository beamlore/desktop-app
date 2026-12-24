use super::game;
use crate::core::*;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

const LAUNCHER: &str = "BeamMP-Launcher.exe";

// ---- Launcher

#[derive(Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct BeamMPSettings {
    custom_launcher_path: Option<String>,
}

fn settings_file() -> Res<PathBuf> {
    Ok(data_dir()?.join("beammp_settings.json"))
}

#[cfg(windows)]
fn registry_entry() -> Option<(Option<PathBuf>, Option<String>)> {
    use winreg::{RegKey, enums::*};
    for (hive, key) in [
        (HKEY_CURRENT_USER, "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall"),
        (HKEY_LOCAL_MACHINE, "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall"),
        (HKEY_LOCAL_MACHINE, "Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall"),
    ] {
        let Ok(root) = RegKey::predef(hive).open_subkey(key) else { continue };
        for name in root.enum_keys().flatten() {
            let Ok(entry) = root.open_subkey(&name) else { continue };
            let get = |v: &str| entry.get_value::<String, _>(v).ok().map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
            if !get("DisplayName").is_some_and(|n| n.to_lowercase().contains("beammp")) {
                continue;
            }
            let exe = get("InstallLocation")
                .map(|d| PathBuf::from(d.trim_matches('"')).join(LAUNCHER))
                .filter(|p| p.is_file())
                .or_else(|| get("DisplayIcon").map(|i| icon_path(&i)).filter(|p| has_ext(p, "exe") && p.is_file()));
            return Some((exe, get("DisplayVersion")));
        }
    }
    None
}

/// Registry icons look like `"C:\x\y.exe",0`
#[cfg(any(windows, test))]
fn icon_path(raw: &str) -> PathBuf {
    let raw = raw.trim();
    let path = match raw.rsplit_once(',') {
        Some((p, n)) if n.trim().parse::<i32>().is_ok() => p,
        _ => raw,
    };
    PathBuf::from(path.trim().trim_matches('"'))
}

pub fn installed_version() -> Option<String> {
    #[cfg(windows)]
    return registry_entry()?.1;
    #[cfg(not(windows))]
    None
}

pub fn find_launcher() -> Option<PathBuf> {
    let custom = settings_file().and_then(|f| read_json::<BeamMPSettings>(&f)).ok().and_then(|s| s.custom_launcher_path);
    let mut paths: Vec<PathBuf> = custom.map(PathBuf::from).into_iter().collect();
    for base in [dirs::data_dir(), dirs::data_local_dir(), dirs::data_local_dir().map(|d| d.join("Programs"))].into_iter().flatten() {
        paths.push(base.join("BeamMP-Launcher").join(LAUNCHER));
        paths.push(base.join("BeamMP").join(LAUNCHER));
    }
    #[cfg(windows)]
    {
        paths.extend(registry_entry().and_then(|(p, _)| p));
        for base in ["C:\\Program Files (x86)", "C:\\Program Files"] {
            paths.push(Path::new(base).join("BeamMP-Launcher").join(LAUNCHER));
            paths.push(Path::new(base).join("BeamMP").join(LAUNCHER));
        }
    }
    for base in [dirs::download_dir(), dirs::desktop_dir(), dirs::home_dir()].into_iter().flatten() {
        paths.push(base.join(LAUNCHER));
    }
    paths.into_iter().find(|p| p.is_file())
}

#[tauri::command(async)]
pub fn set_beammp_path(path: Option<String>) -> Res<()> {
    if path.as_ref().is_some_and(|p| !Path::new(p).is_file() || !has_ext(Path::new(p), "exe")) {
        return Err(format!("Choose {LAUNCHER}"));
    }
    write_json(&settings_file()?, &BeamMPSettings { custom_launcher_path: path })
}

// ---- The BeamMP mod inside the game

/// BeamMP's own mod must be out of the way in single player and back online.
pub fn set_enabled(mods: &Path, on: bool) -> Res<()> {
    let (live, parked) = (mods.join("unpacked").join("beammp"), mods.join("unpacked").join("beammp.disabled"));
    if on && parked.exists() && !live.exists() {
        fs::rename(&parked, &live).map_err(|e| format!("Could not turn the BeamMP mod on: {e}"))?;
    } else if !on && live.exists() {
        if parked.exists() {
            fs::remove_dir_all(&parked).map_err(err)?;
        }
        fs::rename(&live, &parked).map_err(|e| format!("Could not turn the BeamMP mod off: {e}"))?;
    }
    for dir in [mods.to_path_buf(), mods.join("multiplayer")] {
        for entry in fs::read_dir(dir).into_iter().flatten().flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            let lower = name.to_lowercase();
            if !lower.contains("beammp") {
                continue;
            }
            let target = if on && lower.ends_with(".zip.disabled") {
                name[..name.len() - ".disabled".len()].to_string()
            } else if !on && lower.ends_with(".zip") {
                format!("{name}.disabled")
            } else {
                continue;
            };
            fs::rename(entry.path(), entry.path().with_file_name(target)).map_err(err)?;
        }
    }
    Ok(())
}

// ---- Server list

/// The list mixes numbers and numbers in quotes.
#[derive(Default, Deserialize)]
#[serde(untagged)]
enum Num {
    Int(u64),
    Text(String),
    #[default]
    Other,
}

impl Num {
    fn get(&self) -> u64 {
        match self {
            Num::Int(n) => *n,
            Num::Text(s) => s.trim().parse().unwrap_or(0),
            Num::Other => 0,
        }
    }
}

#[derive(Default, Deserialize)]
#[serde(default)]
struct RawServer {
    sname: String,
    sdesc: String,
    owner: String,
    map: String,
    ip: String,
    port: Num,
    players: Num,
    maxplayers: Num,
    modstotal: Num,
    modstotalsize: Num,
    tags: String,
    location: String,
    playerslist: String,
    official: bool,
    password: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerInfo {
    name: String,
    description: String,
    owner: String,
    map: String,
    ip: String,
    port: u16,
    players: u64,
    max_players: u64,
    mods: u64,
    mods_size: u64,
    tags: String,
    location: String,
    player_names: Vec<String>,
    official: bool,
    password: bool,
}

/// Removes BeamMP colour codes such as ^l or ^4.
fn plain(text: &str) -> String {
    let mut out = String::new();
    let mut chars = text.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '^' && chars.peek().is_some_and(|n| n.is_ascii_alphanumeric()) {
            if chars.next() == Some('p') {
                out.push('\n');
            }
        } else {
            out.push(c);
        }
    }
    out.lines().map(|l| l.split_whitespace().collect::<Vec<_>>().join(" ")).collect::<Vec<_>>().join("\n").trim().to_string()
}

/// /levels/west_coast_usa/info.json -> West Coast Usa
fn map_name(path: &str) -> String {
    let id = path.trim_start_matches('/').strip_prefix("levels/").unwrap_or(path).split('/').next().unwrap_or_default();
    crate::archive::display_name(id)
}

impl From<RawServer> for ServerInfo {
    fn from(r: RawServer) -> Self {
        Self {
            name: plain(&r.sname).replace('\n', " "),
            description: plain(&r.sdesc),
            map: map_name(&r.map),
            port: u16::try_from(r.port.get()).ok().filter(|p| *p > 0).unwrap_or(30814),
            players: r.players.get(),
            max_players: r.maxplayers.get(),
            mods: r.modstotal.get(),
            mods_size: r.modstotalsize.get(),
            player_names: r.playerslist.split(';').filter(|n| !n.is_empty()).map(String::from).collect(),
            owner: r.owner,
            ip: r.ip,
            tags: r.tags,
            location: r.location,
            official: r.official,
            password: r.password,
        }
    }
}

#[tauri::command]
pub async fn get_servers() -> Res<Vec<ServerInfo>> {
    let offline = |_| "The BeamMP server list cannot be reached".to_string();
    let client = reqwest::Client::builder().timeout(std::time::Duration::from_secs(15)).build().map_err(err)?;
    let answer = client.get("https://backend.beammp.com/servers-info").send().await.map_err(offline)?;
    let raw: Vec<RawServer> = answer.error_for_status().map_err(offline)?.json().await.map_err(offline)?;
    let mut list: Vec<ServerInfo> = raw.into_iter().filter(|s| !s.ip.is_empty()).map(ServerInfo::from).collect();
    list.sort_by_key(|s| std::cmp::Reverse(s.players));
    Ok(list)
}

/// Joins from inside the running game, or tells the caller to launch first.
#[tauri::command(async)]
pub fn join_running(server: super::bridge::Server) -> Res<bool> {
    let live = super::bridge::status().is_some_and(|s| s.connected);
    if live && game::settings().companion {
        super::bridge::queue_connect(server)?;
    }
    Ok(live)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_new_and_old_server_entries() {
        let json = r#"[{"sname":"^lOfficial^r ^8^l|^r West","port":30855,"players":16,"maxplayers":16,"modstotalsize":"12","map":"/levels/west_coast_usa/info.json","official":true},
            {"sname":"Old","players":"4","maxplayers":"10","port":"bad","ip":"127.0.0.1"}]"#;
        let list: Vec<ServerInfo> = serde_json::from_str::<Vec<RawServer>>(json).unwrap().into_iter().map(Into::into).collect();
        assert_eq!(list[0].name, "Official | West");
        assert_eq!(list[0].map, "West Coast Usa");
        assert_eq!((list[0].players, list[0].mods_size, list[0].port), (16, 12, 30855));
        assert_eq!((list[1].players, list[1].port), (4, 30814));
    }

    #[test]
    fn cleans_registry_icon_paths() {
        assert_eq!(icon_path(r#""C:\A\BeamMP-Launcher.exe",0"#), PathBuf::from(r"C:\A\BeamMP-Launcher.exe"));
        assert_eq!(icon_path(r"C:\A, B\x.exe"), PathBuf::from(r"C:\A, B\x.exe"));
    }

    #[test]
    fn parks_and_restores_the_beammp_mod() {
        let mods = std::env::temp_dir().join(format!("beamlore-mp-{}", new_id()));
        fs::create_dir_all(mods.join("multiplayer")).unwrap();
        fs::write(mods.join("multiplayer").join("BeamMP.zip"), "x").unwrap();
        set_enabled(&mods, false).unwrap();
        assert!(mods.join("multiplayer").join("BeamMP.zip.disabled").exists());
        set_enabled(&mods, true).unwrap();
        assert!(mods.join("multiplayer").join("BeamMP.zip").exists());
        fs::remove_dir_all(mods).unwrap();
    }
}
