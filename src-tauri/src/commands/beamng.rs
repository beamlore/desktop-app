use crate::models::{AppSettings, BeamNGInfo};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

fn get_beamng_base_path() -> Option<PathBuf> {
    dirs::data_local_dir().map(|p| p.join("BeamNG").join("BeamNG.drive"))
}

fn get_settings_path(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .expect("Failed to get app data dir")
        .join("settings.json")
}

fn load_settings(app: &AppHandle) -> AppSettings {
    let path = get_settings_path(app);
    if path.exists() {
        fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default()
    } else {
        AppSettings::default()
    }
}

fn save_settings(app: &AppHandle, settings: &AppSettings) -> Result<(), String> {
    let path = get_settings_path(app);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn detect_beamng(app: AppHandle) -> Result<BeamNGInfo, String> {
    let base_path = get_beamng_base_path();
    let _settings = load_settings(&app);

    if let Some(ref base) = base_path {
        let current_path = base.join("current");
        if current_path.exists() {
            let version = get_beamng_version(&current_path).unwrap_or_else(|| "current".to_string());
            let versions = vec![version.clone()];

            let mods_path = current_path.join("mods").to_string_lossy().to_string();

            return Ok(BeamNGInfo {
                detected: true,
                base_path: Some(base.to_string_lossy().to_string()),
                versions,
                active_version: Some(version),
                mods_path: Some(mods_path),
            });
        }
    }

    Ok(BeamNGInfo {
        detected: false,
        base_path: None,
        versions: vec![],
        active_version: None,
        mods_path: None,
    })
}

fn get_beamng_version(current_path: &std::path::Path) -> Option<String> {
    let version_file = current_path.join("version.txt");
    if version_file.exists() {
        if let Ok(content) = fs::read_to_string(&version_file) {
            let version = content.trim().to_string();
            if !version.is_empty() {
                return Some(version);
            }
        }
    }

    // Fallback: check settings/version.json
    let settings_path = current_path.join("settings").join("version.json");
    if settings_path.exists() {
        if let Ok(content) = fs::read_to_string(&settings_path) {
            if let Ok(json) = serde_json::from_str::<serde_json::Value>(&content) {
                if let Some(version) = json.get("version").and_then(|v| v.as_str()) {
                    return Some(version.to_string());
                }
            }
        }
    }

    None
}

#[tauri::command]
pub async fn get_beamng_versions() -> Result<Vec<String>, String> {
    let base_path = get_beamng_base_path().ok_or("BeamNG not found")?;
    let current_path = base_path.join("current");

    if !current_path.exists() {
        return Err("BeamNG.drive folder not found".to_string());
    }

    let version = get_beamng_version(&current_path).unwrap_or_else(|| "current".to_string());
    Ok(vec![version])
}

#[tauri::command]
pub async fn set_active_version(app: AppHandle, version: String) -> Result<(), String> {
    let mut settings = load_settings(&app);
    settings.active_version = Some(version);
    save_settings(&app, &settings)
}

#[tauri::command]
pub async fn get_mods_path(_version: String) -> Result<String, String> {
    let base_path = get_beamng_base_path().ok_or("BeamNG not found")?;
    let mods_path = base_path.join("current").join("mods");

    if !mods_path.exists() {
        fs::create_dir_all(&mods_path).map_err(|e| e.to_string())?;
    }

    Ok(mods_path.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn open_mods_folder(_version: String) -> Result<(), String> {
    let base_path = get_beamng_base_path().ok_or("BeamNG not found")?;
    let mods_path = base_path.join("current").join("mods");

    if !mods_path.exists() {
        fs::create_dir_all(&mods_path).map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&mods_path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&mods_path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&mods_path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub async fn open_beamng_folder() -> Result<(), String> {
    let base_path = get_beamng_base_path().ok_or("BeamNG not found")?;

    if !base_path.exists() {
        return Err("BeamNG folder not found".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&base_path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&base_path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&base_path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}
