use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeamMPInfo {
    pub detected: bool,
    pub launcher_path: Option<String>,
    pub version: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
struct RawBeamMPServer {
    sname: String,
    players: String,
    maxplayers: String,
    map: String,
    ip: String,
    port: String,
    official: bool,
    owner: String,
    sdesc: String,
    modlist: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BeamMPServer {
    pub name: String,
    pub players: u32,
    pub max_players: u32,
    pub map: String,
    pub ip: String,
    pub port: u16,
    pub official: bool,
    pub owner: String,
    pub sdesc: String,
    pub modlist: String,
}

fn get_beamlore_data_dir() -> Option<PathBuf> {
    dirs::data_local_dir().map(|p| p.join("beamlore"))
}

fn get_beammp_settings_file() -> Option<PathBuf> {
    get_beamlore_data_dir().map(|p| p.join("beammp_settings.json"))
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct BeamMPSettings {
    custom_launcher_path: Option<String>,
}

fn load_beammp_settings() -> BeamMPSettings {
    if let Some(path) = get_beammp_settings_file() {
        if path.exists() {
            if let Ok(content) = std::fs::read_to_string(&path) {
                if let Ok(settings) = serde_json::from_str(&content) {
                    return settings;
                }
            }
        }
    }
    BeamMPSettings::default()
}

fn save_beammp_settings(settings: &BeamMPSettings) -> Result<(), String> {
    let dir = get_beamlore_data_dir().ok_or("Could not determine data directory")?;
    if !dir.exists() {
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    }

    let path = get_beammp_settings_file().ok_or("Could not determine settings file path")?;
    let content = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    std::fs::write(&path, content).map_err(|e| e.to_string())
}

pub fn find_beammp_launcher() -> Option<PathBuf> {
    let settings = load_beammp_settings();
    if let Some(custom_path) = settings.custom_launcher_path {
        let path = PathBuf::from(&custom_path);
        if path.exists() {
            return Some(path);
        }
    }

    let mut possible_paths = vec![
        PathBuf::from("C:\\Program Files (x86)\\BeamMP\\BeamMP-Launcher.exe"),
        PathBuf::from("C:\\Program Files\\BeamMP\\BeamMP-Launcher.exe"),
        PathBuf::from("C:\\Program Files (x86)\\Steam\\steamapps\\common\\BeamNG.drive\\BeamMP-Launcher.exe"),
    ];

    if let Some(local) = dirs::data_local_dir() {
        possible_paths.push(local.join("BeamMP").join("BeamMP-Launcher.exe"));
        possible_paths.push(local.join("Programs").join("BeamMP").join("BeamMP-Launcher.exe"));
    }

    if let Some(downloads) = dirs::download_dir() {
        possible_paths.push(downloads.join("BeamMP-Launcher.exe"));
    }

    if let Some(desktop) = dirs::desktop_dir() {
        possible_paths.push(desktop.join("BeamMP-Launcher.exe"));
    }

    if let Some(home) = dirs::home_dir() {
        possible_paths.push(home.join("BeamMP-Launcher.exe"));
    }

    possible_paths.into_iter().find(|p| p.exists())
}

#[tauri::command]
pub async fn detect_beammp() -> Result<BeamMPInfo, String> {
    let launcher_path = find_beammp_launcher();
    Ok(BeamMPInfo {
        detected: launcher_path.is_some(),
        launcher_path: launcher_path.map(|p| p.to_string_lossy().to_string()),
        version: None,
    })
}

#[tauri::command]
pub async fn is_beammp_installed() -> Result<bool, String> {
    Ok(find_beammp_launcher().is_some())
}

#[tauri::command]
pub async fn get_beammp_launcher_path() -> Result<Option<String>, String> {
    Ok(find_beammp_launcher().map(|p| p.to_string_lossy().to_string()))
}

#[tauri::command]
pub async fn set_beammp_launcher_path(path: Option<String>) -> Result<(), String> {
    let mut settings = load_beammp_settings();
    settings.custom_launcher_path = path;
    save_beammp_settings(&settings)
}

#[tauri::command]
pub async fn fetch_beammp_servers() -> Result<Vec<BeamMPServer>, String> {
    let response = reqwest::get("https://backend.beammp.com/servers-info")
        .await
        .map_err(|e| format!("Failed to fetch servers: {}", e))?;

    if !response.status().is_success() {
        return Err(format!("Server returned status: {}", response.status()));
    }

    let raw_servers: Vec<RawBeamMPServer> = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse server list: {}", e))?;

    let servers = raw_servers
        .into_iter()
        .map(|raw| BeamMPServer {
            name: raw.sname,
            players: raw.players.parse().unwrap_or(0),
            max_players: raw.maxplayers.parse().unwrap_or(0),
            map: raw.map,
            ip: raw.ip,
            port: raw.port.parse().unwrap_or(30814),
            official: raw.official,
            owner: raw.owner,
            sdesc: raw.sdesc,
            modlist: raw.modlist,
        })
        .collect();

    Ok(servers)
}

#[tauri::command]
pub async fn launch_beammp(
    app: tauri::AppHandle,
    profile_id: String,
    version: String,
) -> Result<(), String> {
    use crate::commands::bridge::install_companion_mod_internal;
    use crate::commands::profiles::{is_beamng_running, sync_profile_to_beamng_internal};

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;

        let launcher_path = find_beammp_launcher()
            .ok_or("BeamMP launcher not found. Please install it from beammp.com")?;

        if is_beamng_running().await? {
            return Err("BeamNG is already running".to_string());
        }

        sync_profile_to_beamng_internal(profile_id, version, true).await?;
        install_companion_mod_internal(&app)?;

        std::process::Command::new(&launcher_path)
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Failed to launch BeamMP: {}", e))?;

        Ok(())
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, profile_id, version);
        Err("BeamMP is only supported on Windows".to_string())
    }
}

#[tauri::command]
pub async fn is_beammp_running() -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;

        let output = std::process::Command::new("tasklist")
            .args(["/FI", "IMAGENAME eq BeamMP-Launcher.exe", "/NH"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| e.to_string())?;

        Ok(String::from_utf8_lossy(&output.stdout).contains("BeamMP-Launcher.exe"))
    }

    #[cfg(not(target_os = "windows"))]
    {
        Ok(false)
    }
}
