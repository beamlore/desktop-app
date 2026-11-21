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
#[serde(untagged)]
enum IntOrString {
    Int(u64),
    Str(String),
}

impl Default for IntOrString {
    fn default() -> Self {
        Self::Int(0)
    }
}

impl IntOrString {
    fn as_u32(&self, default: u32) -> u32 {
        match self {
            Self::Int(n) => u32::try_from(*n).unwrap_or(default),
            Self::Str(s) => s.trim().parse().unwrap_or(default),
        }
    }

    fn as_u16(&self, default: u16) -> u16 {
        match self {
            Self::Int(n) => u16::try_from(*n).unwrap_or(default),
            Self::Str(s) => s.trim().parse().unwrap_or(default),
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
struct RawBeamMPServer {
    #[serde(default)]
    sname: String,
    #[serde(default)]
    players: IntOrString,
    #[serde(default)]
    maxplayers: IntOrString,
    #[serde(default)]
    map: String,
    #[serde(default)]
    ip: String,
    #[serde(default)]
    port: IntOrString,
    #[serde(default)]
    official: bool,
    #[serde(default)]
    owner: String,
    #[serde(default)]
    sdesc: String,
    #[serde(default)]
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

#[cfg(target_os = "windows")]
fn clean_display_icon_path(raw: &str) -> PathBuf {
    let trimmed = raw.trim().trim_matches('"');
    let without_index = match trimmed.rsplit_once(',') {
        Some((prefix, suffix)) if suffix.trim().chars().all(|c| c.is_ascii_digit() || c == '-') => {
            prefix.trim().trim_matches('"')
        }
        _ => trimmed,
    };
    PathBuf::from(without_index)
}

#[cfg(target_os = "windows")]
fn find_beammp_in_registry() -> Option<(Option<PathBuf>, Option<String>)> {
    use winreg::RegKey;
    use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ};

    let uninstall_roots = [
        (HKEY_CURRENT_USER, "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall"),
        (HKEY_LOCAL_MACHINE, "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall"),
        (HKEY_LOCAL_MACHINE, "Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall"),
    ];

    for (hive, subkey_path) in uninstall_roots {
        let Ok(root) = RegKey::predef(hive).open_subkey_with_flags(subkey_path, KEY_READ) else {
            continue;
        };

        for name in root.enum_keys().flatten() {
            let Ok(entry) = root.open_subkey_with_flags(&name, KEY_READ) else {
                continue;
            };
            let Ok(display_name) = entry.get_value::<String, _>("DisplayName") else {
                continue;
            };
            if !display_name.to_lowercase().contains("beammp") {
                continue;
            }

            let display_version = entry
                .get_value::<String, _>("DisplayVersion")
                .ok()
                .map(|v| v.trim().to_string())
                .filter(|v| !v.is_empty());

            let install_location_exe = entry
                .get_value::<String, _>("InstallLocation")
                .ok()
                .map(|loc| PathBuf::from(loc.trim()).join("BeamMP-Launcher.exe"))
                .filter(|p| p.is_file());

            let exe_path = install_location_exe.or_else(|| {
                entry
                    .get_value::<String, _>("DisplayIcon")
                    .ok()
                    .map(|icon| clean_display_icon_path(&icon))
                    .filter(|p| {
                        p.extension()
                            .and_then(|e| e.to_str())
                            .is_some_and(|e| e.eq_ignore_ascii_case("exe"))
                            && p.is_file()
                    })
            });

            if exe_path.is_some() || display_version.is_some() {
                return Some((exe_path, display_version));
            }
        }
    }

    None
}

pub fn find_beammp_launcher() -> Option<PathBuf> {
    let settings = load_beammp_settings();
    if let Some(custom_path) = settings.custom_launcher_path {
        let path = PathBuf::from(&custom_path);
        if path.exists() {
            return Some(path);
        }
    }

    let mut possible_paths = Vec::new();

    // Official Windows installer default (%APPDATA%\BeamMP-Launcher\BeamMP-Launcher.exe)
    if let Some(roaming) = dirs::data_dir() {
        possible_paths.push(roaming.join("BeamMP-Launcher").join("BeamMP-Launcher.exe"));
        possible_paths.push(roaming.join("BeamMP").join("BeamMP-Launcher.exe"));
    }

    #[cfg(target_os = "windows")]
    if let Some((Some(reg_path), _)) = find_beammp_in_registry() {
        possible_paths.push(reg_path);
    }

    if let Some(local) = dirs::data_local_dir() {
        possible_paths.push(local.join("BeamMP-Launcher").join("BeamMP-Launcher.exe"));
        possible_paths.push(
            local
                .join("Programs")
                .join("BeamMP-Launcher")
                .join("BeamMP-Launcher.exe"),
        );
        possible_paths.push(local.join("BeamMP").join("BeamMP-Launcher.exe"));
        possible_paths.push(
            local
                .join("Programs")
                .join("BeamMP")
                .join("BeamMP-Launcher.exe"),
        );
    }

    possible_paths.extend([
        PathBuf::from("C:\\Program Files (x86)\\BeamMP-Launcher\\BeamMP-Launcher.exe"),
        PathBuf::from("C:\\Program Files\\BeamMP-Launcher\\BeamMP-Launcher.exe"),
        PathBuf::from("C:\\Program Files (x86)\\BeamMP\\BeamMP-Launcher.exe"),
        PathBuf::from("C:\\Program Files\\BeamMP\\BeamMP-Launcher.exe"),
        PathBuf::from("C:\\Program Files (x86)\\Steam\\steamapps\\common\\BeamNG.drive\\BeamMP-Launcher.exe"),
    ]);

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
    let version = if launcher_path.is_some() {
        #[cfg(target_os = "windows")]
        {
            find_beammp_in_registry().and_then(|(_, ver)| ver)
        }
        #[cfg(not(target_os = "windows"))]
        {
            None
        }
    } else {
        None
    };

    Ok(BeamMPInfo {
        detected: launcher_path.is_some(),
        launcher_path: launcher_path.map(|p| p.to_string_lossy().to_string()),
        version,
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
            players: raw.players.as_u32(0),
            max_players: raw.maxplayers.as_u32(0),
            map: raw.map,
            ip: raw.ip,
            port: raw.port.as_u16(30814),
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

        let mut cmd = std::process::Command::new(&launcher_path);
        if let Some(parent) = launcher_path.parent() {
            cmd.current_dir(parent);
        }
        cmd.creation_flags(CREATE_NO_WINDOW)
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_live_integer_server_fields() {
        let json = r#"[{
            "owner": "mack29446",
            "ip": "15.204.242.33",
            "port": 30855,
            "sname": "Official BeamMP Server",
            "sdesc": "Official BeamMP Server",
            "map": "/levels/west_coast_usa/info.json",
            "players": 16,
            "maxplayers": 16,
            "modlist": "",
            "official": true
        }]"#;

        let parsed: Vec<RawBeamMPServer> = serde_json::from_str(json).unwrap();
        assert_eq!(parsed.len(), 1);
        assert_eq!(parsed[0].players.as_u32(0), 16);
        assert_eq!(parsed[0].maxplayers.as_u32(0), 16);
        assert_eq!(parsed[0].port.as_u16(30814), 30855);
        assert!(parsed[0].official);
    }

    #[test]
    fn parses_legacy_string_server_fields_and_defaults() {
        let json = r#"[{
            "sname": "Legacy Server",
            "players": "4",
            "maxplayers": "10",
            "map": "/levels/gridmap_v2/info.json",
            "ip": "127.0.0.1",
            "port": "invalid"
        }]"#;

        let parsed: Vec<RawBeamMPServer> = serde_json::from_str(json).unwrap();
        assert_eq!(parsed.len(), 1);
        assert_eq!(parsed[0].players.as_u32(0), 4);
        assert_eq!(parsed[0].maxplayers.as_u32(0), 10);
        assert_eq!(parsed[0].port.as_u16(30814), 30814);
        assert!(!parsed[0].official);
        assert_eq!(parsed[0].owner, "");
        assert_eq!(parsed[0].sdesc, "");
        assert_eq!(parsed[0].modlist, "");
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn cleans_registry_display_icon_paths() {
        assert_eq!(
            clean_display_icon_path(r#""C:\Users\amare\AppData\Roaming\BeamMP-Launcher\BeamMP-Launcher.exe",0"#),
            PathBuf::from(r"C:\Users\amare\AppData\Roaming\BeamMP-Launcher\BeamMP-Launcher.exe")
        );
        assert_eq!(
            clean_display_icon_path(r"C:\Users\amare\AppData\Roaming\BeamMP-Launcher\BeamMP-Launcher.exe"),
            PathBuf::from(r"C:\Users\amare\AppData\Roaming\BeamMP-Launcher\BeamMP-Launcher.exe")
        );
    }
}
