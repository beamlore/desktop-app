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

/// The same place and the same source that BeamMP uses to update itself. Its installer
/// would start the game right away, so it is not used here.
#[tauri::command]
pub async fn install_beammp() -> Res<()> {
    const BACKEND: &str = "https://backend.beammp.com";
    if !cfg!(windows) {
        return Err("BeamMP works only on Windows".into());
    }
    if find_launcher().is_some() {
        return Ok(());
    }
    let offline = |_| "BeamMP cannot be reached".to_string();
    let client = reqwest::Client::builder().timeout(std::time::Duration::from_secs(180)).build().map_err(err)?;
    let get = async |path: &str| client.get(format!("{BACKEND}/{path}")).send().await.and_then(|a| a.error_for_status()).map_err(offline);
    let hash = get("sha/launcher").await?.text().await.map_err(offline)?;
    let exe = get("builds/launcher?download=true").await?.bytes().await.map_err(offline)?;
    check_download(&exe, &hash)?;
    let dir = dirs::data_dir().ok_or("Could not find the app data folder")?.join("BeamMP-Launcher");
    fs::create_dir_all(&dir).map_err(err)?;
    write_atomic(&dir.join(LAUNCHER), &exe)?;
    crate::commands::logs::info("Installed BeamMP");
    Ok(())
}

fn check_download(exe: &[u8], hash: &str) -> Res<()> {
    use sha2::{Digest, Sha256};
    let real: String = Sha256::digest(exe).iter().map(|b| format!("{b:02x}")).collect();
    if !exe.starts_with(b"MZ") || !real.eq_ignore_ascii_case(hash.trim()) {
        return Err("The download of BeamMP was damaged. Try again".into());
    }
    Ok(())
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

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Join {
    Joining,
    /// The game runs without BeamMP, it only loads at the start
    SinglePlayer,
    /// The game does not report to Beamlore
    Silent,
}

fn can_join(status: Option<&super::bridge::GameStatus>) -> Join {
    match status {
        None => Join::Silent,
        Some(s) if s.multiplayer.as_ref().is_some_and(|m| m.beammp_loaded) => Join::Joining,
        Some(_) => Join::SinglePlayer,
    }
}

/// Joins from inside the running game when that is possible.
#[tauri::command(async)]
pub fn join_running(server: super::bridge::Server) -> Res<Join> {
    let join = can_join(super::bridge::status().as_ref());
    if join == Join::Joining {
        super::bridge::queue_connect(server)?;
    }
    Ok(join)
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
    fn joins_only_when_beammp_is_in_the_game() {
        let status = |text: &str| serde_json::from_str::<super::super::bridge::GameStatus>(text).unwrap();
        assert_eq!(can_join(None), Join::Silent);
        assert_eq!(can_join(Some(&status("{}"))), Join::SinglePlayer);
        assert_eq!(can_join(Some(&status(r#"{"multiplayer":{"beammpLoaded":false}}"#))), Join::SinglePlayer);
        assert_eq!(can_join(Some(&status(r#"{"multiplayer":{"beammpLoaded":true}}"#))), Join::Joining);
    }

    #[test]
    fn takes_only_the_real_launcher() {
        let hash = "0c81da814af4d1cf05d3cdb6fdf5d1d6ea2eb3b26d4e4c8c3b9f2a7ab1e0f000";
        assert!(check_download(b"MZ", hash).is_err());
        assert!(check_download(b"<html>", "").is_err());
        use sha2::{Digest, Sha256};
        let real: String = Sha256::digest(b"MZ launcher").iter().map(|b| format!("{b:02X}")).collect();
        assert!(check_download(b"MZ launcher", &format!("{real}\n")).is_ok());
    }

    /// Needs the network and writes to the real place: `cargo test installs_beammp -- --ignored`
    #[test]
    #[ignore]
    fn installs_beammp() {
        tauri::async_runtime::block_on(install_beammp()).unwrap();
        assert!(find_launcher().is_some());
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
