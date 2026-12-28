use super::{beammp, bridge, discord, logs, profiles};
use crate::core::*;
use crate::models::Settings;
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::Command;

const EXE: &str = "BeamNG.drive.x64.exe";
const STEAM_APP: &str = "284160";

pub fn settings() -> Settings {
    data_dir().and_then(|d| read_json(&d.join("settings.json"))).unwrap_or_default()
}

pub fn change_settings(edit: impl FnOnce(&mut Settings)) -> Res<()> {
    let _guard = lock_store();
    let path = data_dir()?.join("settings.json");
    let mut s: Settings = read_json(&path)?;
    edit(&mut s);
    write_json(&path, &s)
}

// ---- Folder with mods, logs and saves

fn version_key(name: &str) -> Vec<u32> {
    name.split('.').map(|p| p.parse().unwrap_or(0)).collect()
}

/// Newer games use BeamNG/BeamNG.drive/current, older ones BeamNG.drive/<version>.
fn user_dir_in(local: &Path) -> Option<PathBuf> {
    let current = local.join("BeamNG").join("BeamNG.drive").join("current");
    if current.is_dir() {
        return Some(current);
    }
    let mut old: Vec<PathBuf> = std::fs::read_dir(local.join("BeamNG.drive"))
        .ok()?
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.is_dir() && p.file_name().is_some_and(|n| n.to_string_lossy().starts_with("0.")))
        .collect();
    old.sort_by_key(|p| version_key(&p.file_name().unwrap_or_default().to_string_lossy()));
    old.pop()
}

pub fn user_dir() -> Res<PathBuf> {
    if let Some(p) = settings().user_folder.map(PathBuf::from).filter(|p| p.is_dir()) {
        return Ok(p);
    }
    let mut roots: Vec<PathBuf> = dirs::data_local_dir().into_iter().collect();
    // Proton keeps a Windows folder tree per game
    for steam in steam_libraries() {
        roots.push(steam.join(format!("steamapps/compatdata/{STEAM_APP}/pfx/drive_c/users/steamuser/AppData/Local")));
    }
    roots
        .iter()
        .find_map(|r| user_dir_in(r))
        .ok_or("BeamNG has no folder for mods yet. Start the game once, or choose the folder in the settings".into())
}

pub fn mods_dir() -> Res<PathBuf> {
    let dir = user_dir()?.join("mods");
    std::fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir)
}

/// A value from BeamNG.drive.ini, which the game keeps next to its user folder since 0.37
fn ini_value(dir: &Path, key: &str) -> Option<String> {
    let text = std::fs::read_to_string(dir.parent()?.with_extension("drive.ini")).ok()?;
    text.trim_start_matches('\u{feff}')
        .lines()
        .filter_map(|l| l.split_once('='))
        .find(|(k, _)| k.trim() == key)
        .map(|(_, v)| v.trim().to_string())
}

fn game_version(dir: &Path) -> Option<String> {
    let short = |v: &str| v.trim().split('.').take(2).collect::<Vec<_>>().join(".");
    if let Some(v) = ini_value(dir, "version") {
        return Some(short(&v));
    }
    let file = std::fs::read_to_string(dir.join("version.txt")).unwrap_or_default();
    if !file.trim().is_empty() {
        return Some(short(&file));
    }
    let json: serde_json::Value = read_json(&dir.join("settings").join("version.json")).ok()?;
    if let Some(v) = json.get("version").and_then(|v| v.as_str()) {
        return Some(short(v));
    }
    let name = dir.file_name()?.to_string_lossy().to_string();
    name.starts_with("0.").then_some(name)
}

// ---- Program

fn steam_roots() -> Vec<PathBuf> {
    let mut roots = Vec::new();
    #[cfg(windows)]
    {
        use winreg::{RegKey, enums::*};
        for (hive, key, value) in [
            (HKEY_CURRENT_USER, "Software\\Valve\\Steam", "SteamPath"),
            (HKEY_LOCAL_MACHINE, "Software\\WOW6432Node\\Valve\\Steam", "InstallPath"),
        ] {
            if let Ok(p) = RegKey::predef(hive).open_subkey(key).and_then(|k| k.get_value::<String, _>(value)) {
                roots.push(PathBuf::from(p));
            }
        }
        roots.push("C:\\Program Files (x86)\\Steam".into());
    }
    #[cfg(not(windows))]
    if let Some(home) = dirs::home_dir() {
        roots.extend([
            home.join(".steam/steam"),
            home.join(".local/share/Steam"),
            home.join(".var/app/com.valvesoftware.Steam/.local/share/Steam"),
        ]);
    }
    roots
}

fn library_paths(vdf: &str) -> Vec<PathBuf> {
    vdf.lines()
        .filter_map(|l| l.trim().strip_prefix("\"path\""))
        .filter_map(|rest| rest.split('"').nth(1))
        .map(|p| PathBuf::from(p.replace("\\\\", "\\")))
        .collect()
}

fn steam_libraries() -> Vec<PathBuf> {
    let mut all = Vec::new();
    for root in steam_roots() {
        if let Ok(vdf) = std::fs::read_to_string(root.join("steamapps").join("libraryfolders.vdf")) {
            all.extend(library_paths(&vdf));
        }
        all.push(root);
    }
    all
}

fn game_exe() -> Option<PathBuf> {
    if let Some(p) = settings().game_exe.map(PathBuf::from).filter(|p| p.is_file()) {
        return Some(p);
    }
    steam_libraries()
        .into_iter()
        .map(|l| l.join("steamapps").join("common").join("BeamNG.drive").join("Bin64").join(EXE))
        // The game notes its own place, which also covers copies outside Steam
        .chain(user_dir().ok().and_then(|d| ini_value(&d, "installPath")).map(|p| Path::new(&p).join("Bin64").join(EXE)))
        .find(|p| p.is_file())
}

/// The VR software that is set as the default for games, SteamVR for example
#[cfg(windows)]
fn vr_ready() -> bool {
    use winreg::{RegKey, enums::*};
    RegKey::predef(HKEY_LOCAL_MACHINE)
        .open_subkey("SOFTWARE\\Khronos\\OpenXR\\1")
        .and_then(|k| k.get_value::<String, _>("ActiveRuntime"))
        .is_ok_and(|p| Path::new(&p).is_file())
}

/// Steam starts the game there, without a way to choose the renderer
#[cfg(not(windows))]
fn vr_ready() -> bool {
    false
}

/// BeamNG recommends Vulkan for VR. The BeamMP launcher hands on what follows the dashes.
fn launch_args(multiplayer: bool, vr: bool) -> &'static [&'static str] {
    match (vr, multiplayer) {
        (false, _) => &[],
        (true, false) => &["-gfx", "vk"],
        (true, true) => &["--", "-gfx", "vk"],
    }
}

// ---- Commands

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Setup {
    exe: Option<String>,
    user_folder: Option<String>,
    version: Option<String>,
    exe_is_custom: bool,
    user_folder_is_custom: bool,
    companion: bool,
    companion_version: Option<String>,
    /// Missing when this build cannot talk to Discord
    discord: Option<bool>,
    beammp: Option<String>,
    beammp_version: Option<String>,
    /// Beamlore can fetch BeamMP by itself here
    beammp_installable: bool,
    /// Start in VR, missing on a PC without VR software
    vr: Option<bool>,
    thumbs: String,
}

#[tauri::command(async)]
pub fn get_setup() -> Res<Setup> {
    let s = settings();
    let user = user_dir().ok();
    let text = |p: PathBuf| p.to_string_lossy().to_string();
    let beammp = beammp::find_launcher();
    Ok(Setup {
        version: user.as_deref().and_then(game_version),
        companion_version: bridge::installed_version(),
        user_folder: user.map(text),
        exe: game_exe().map(text),
        exe_is_custom: s.game_exe.is_some(),
        user_folder_is_custom: s.user_folder.is_some(),
        companion: s.companion,
        discord: discord::setting(),
        beammp_version: beammp.as_ref().and_then(|_| beammp::installed_version()),
        beammp: beammp.map(text),
        beammp_installable: cfg!(windows),
        vr: vr_ready().then_some(s.vr),
        thumbs: text(sub_dir("thumbs")?),
    })
}

#[tauri::command(async)]
pub fn set_game_exe(path: Option<String>) -> Res<()> {
    if let Some(p) = &path {
        let name = Path::new(p).file_name().unwrap_or_default().to_string_lossy().to_lowercase();
        if !name.starts_with("beamng") || !Path::new(p).is_file() {
            return Err(format!("Choose {EXE} from the game's Bin64 folder"));
        }
    }
    change_settings(|s| s.game_exe = path)
}

#[tauri::command(async)]
pub fn set_vr(on: bool) -> Res<()> {
    change_settings(|s| s.vr = on)
}

#[tauri::command(async)]
pub fn set_user_folder(path: Option<String>) -> Res<()> {
    let path = match path {
        None => None,
        Some(p) => {
            let p = PathBuf::from(p);
            // Accept the folder itself or one above it
            let inner = [p.join("current"), p.clone()].into_iter().find(|d| d.join("mods").is_dir() || d.join("settings").is_dir());
            Some(inner.ok_or("This folder has no BeamNG mods or settings in it")?.to_string_lossy().to_string())
        }
    };
    change_settings(|s| s.user_folder = path)
}

#[tauri::command(async)]
pub fn open_place(place: String) -> Res<()> {
    open_folder(&match place.as_str() {
        "library" => library_dir()?,
        "mods" => mods_dir()?,
        "game" => user_dir()?,
        "data" => data_dir()?,
        _ => return Err("Unknown folder".into()),
    })
}

fn process_names() -> String {
    #[cfg(windows)]
    let cmd = {
        use std::os::windows::process::CommandExt;
        let mut c = Command::new("tasklist");
        c.args(["/FI", "IMAGENAME eq Beam*", "/FO", "CSV", "/NH"]).creation_flags(0x0800_0000);
        c
    };
    #[cfg(not(windows))]
    let cmd = {
        let mut c = Command::new("ps");
        c.args(["-A", "-o", "pid=,args="]);
        c
    };
    let mut cmd = cmd;
    cmd.output().map(|o| String::from_utf8_lossy(&o.stdout).to_lowercase()).unwrap_or_default()
}

fn game_in(list: &str) -> bool {
    list.contains("beamng.drive.x64") || list.contains("beamng.drive.exe")
}

/// The first plain number in a line is the process id, on Windows and on Linux
fn pid_in(list: &str) -> Option<u32> {
    let line = list.lines().filter(|l| game_in(l)).max_by_key(|l| l.contains("beamng.drive.x64"))?;
    line.split(|c: char| !c.is_ascii_alphanumeric()).find_map(|word| word.parse().ok())
}

pub fn running_pid() -> Option<u32> {
    pid_in(&process_names())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameState {
    running: bool,
    beammp_running: bool,
    /// Live data from the companion mod, only while it reports
    status: Option<bridge::GameStatus>,
}

#[tauri::command(async)]
pub fn poll_game() -> GameState {
    let list = process_names();
    let running = game_in(&list);
    GameState { running, beammp_running: list.contains("beammp-launcher"), status: bridge::status().filter(|_| running) }
}

#[tauri::command(async)]
pub fn launch(profile_id: String, multiplayer: bool, server: Option<bridge::Server>) -> Res<profiles::SyncReport> {
    start(&profile_id, multiplayer, server).inspect_err(|e| logs::error("Launch failed", e))
}

fn start(profile_id: &str, multiplayer: bool, server: Option<bridge::Server>) -> Res<profiles::SyncReport> {
    if game_in(&process_names()) {
        return Err("BeamNG is already running".into());
    }
    let program = if multiplayer {
        beammp::find_launcher().ok_or("BeamMP was not found. Install it from beammp.com")?
    } else {
        game_exe().ok_or("BeamNG.drive was not found. Choose the game in the settings")?
    };
    let vr = settings().vr && vr_ready();
    // Before its first start the game has no folder for mods yet, it creates that itself
    let report = if user_dir().is_err() {
        profiles::SyncReport { first_start: true, ..Default::default() }
    } else {
        let report = profiles::sync(profile_id, multiplayer)?;
        bridge::clear_commands();
        if settings().companion {
            bridge::install()?;
            if vr {
                bridge::queue_vr()?;
            }
        }
        if let Some(s) = server {
            bridge::queue_connect(s)?;
        }
        report
    };

    let mut cmd = Command::new(&program);
    cmd.args(launch_args(multiplayer, vr));
    if let Some(dir) = program.parent() {
        cmd.current_dir(dir);
    }
    #[cfg(windows)]
    if multiplayer {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    #[cfg(not(windows))]
    if !multiplayer {
        // The Windows build needs Proton, so Steam has to start it
        cmd = Command::new("steam");
        cmd.arg(format!("steam://rungameid/{STEAM_APP}"));
    }
    cmd.spawn().map_err(|e| format!("The game could not be started: {e}"))?;
    logs::info(format!("Launched with {} mods{}{}", report.mods, if multiplayer { " in BeamMP" } else { "" }, if vr { " in VR" } else { "" }));
    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vr_needs_vulkan_with_and_without_beammp() {
        assert!(launch_args(false, false).is_empty() && launch_args(true, false).is_empty());
        assert_eq!(launch_args(false, true), ["-gfx", "vk"]);
        assert_eq!(launch_args(true, true), ["--", "-gfx", "vk"]);
        // Settings from before the switch existed
        assert!(!serde_json::from_str::<Settings>(r#"{"companion":true}"#).unwrap().vr);
    }

    #[test]
    fn reads_steam_library_folders() {
        let vdf = "\"libraryfolders\"\n{\n\t\"0\"\n\t{\n\t\t\"path\"\t\t\"C:\\\\Program Files (x86)\\\\Steam\"\n\t}\n\t\"1\"\n\t{\n\t\t\"path\"\t\t\"G:\\\\Games\"\n";
        assert_eq!(library_paths(vdf), [PathBuf::from("C:\\Program Files (x86)\\Steam"), PathBuf::from("G:\\Games")]);
    }

    #[test]
    fn finds_new_and_old_user_folders() {
        let root = std::env::temp_dir().join(format!("beamlore-user-{}", new_id()));
        for v in ["0.9", "0.32", "0.31"] {
            std::fs::create_dir_all(root.join("BeamNG.drive").join(v)).unwrap();
        }
        assert!(user_dir_in(&root).unwrap().ends_with("0.32"));
        let current = root.join("BeamNG").join("BeamNG.drive").join("current");
        std::fs::create_dir_all(&current).unwrap();
        assert_eq!(user_dir_in(&root).unwrap(), current);
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn reads_version_and_place_from_the_ini() {
        let root = std::env::temp_dir().join(format!("beamlore-ini-{}", new_id()));
        let current = root.join("BeamNG").join("BeamNG.drive").join("current");
        std::fs::create_dir_all(&current).unwrap();
        assert_eq!(game_version(&current), None);
        std::fs::write(root.join("BeamNG").join("BeamNG.drive.ini"), "\u{feff}version = 0.41.0.0\r\ninstallPath = S:\\Games\\BeamNG.drive\\\r\n").unwrap();
        assert_eq!(game_version(&current).as_deref(), Some("0.41"));
        assert_eq!(ini_value(&current, "installPath").as_deref(), Some("S:\\Games\\BeamNG.drive\\"));
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn recognises_the_running_game() {
        assert!(game_in("\"beamng.drive.x64.exe\",\"123\""));
        assert!(!game_in("\"beammp-launcher.exe\",\"123\""));
    }

    #[test]
    fn finds_the_process_of_the_game() {
        let windows = "\"beamng.drive.exe\",\"11\",\"console\",\"1\",\"9.120 k\"\r\n\"beamng.drive.x64.exe\",\"4242\",\"console\",\"1\",\"3.120.000 k\"";
        assert_eq!(pid_in(windows), Some(4242));
        assert_eq!(pid_in("   77 bash\n  815 z:\\games\\bin64\\beamng.drive.x64.exe -x 3"), Some(815));
        assert_eq!(pid_in("\"beammp-launcher.exe\",\"123\""), None);
    }
}
