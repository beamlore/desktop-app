use crate::models::{BeamloreExport, ExportType, LibraryData, Profile, ProfileMod, ProfilesData};
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

fn get_beamlore_data_dir() -> Option<PathBuf> {
    dirs::data_local_dir().map(|p| p.join("beamlore"))
}

fn get_profiles_file() -> Option<PathBuf> {
    get_beamlore_data_dir().map(|p| p.join("profiles.json"))
}

fn get_library_dir() -> Option<PathBuf> {
    get_beamlore_data_dir().map(|p| p.join("library"))
}

fn get_library_data_file() -> Option<PathBuf> {
    get_beamlore_data_dir().map(|p| p.join("library.json"))
}

fn get_beamng_base_path() -> Option<PathBuf> {
    dirs::data_local_dir().map(|p| p.join("BeamNG").join("BeamNG.drive"))
}

fn get_beamng_mods_path(_version: &str) -> Option<PathBuf> {
    get_beamng_base_path().map(|p| p.join("current").join("mods"))
}

fn now_timestamp() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}

fn generate_id() -> String {
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};

    let mut hasher = DefaultHasher::new();
    now_timestamp().hash(&mut hasher);
    std::process::id().hash(&mut hasher);
    let random: u64 = rand::random();
    random.hash(&mut hasher);
    format!("{:x}", hasher.finish())
}

fn load_profiles_data() -> ProfilesData {
    if let Some(path) = get_profiles_file() {
        if path.exists() {
            if let Ok(content) = fs::read_to_string(&path) {
                if let Ok(data) = serde_json::from_str(&content) {
                    return data;
                }
            }
        }
    }
    ProfilesData::default()
}

fn save_profiles_data(data: &ProfilesData) -> Result<(), String> {
    let dir = get_beamlore_data_dir().ok_or("Could not determine data directory")?;
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    }

    let path = get_profiles_file().ok_or("Could not determine profiles file path")?;
    let content = serde_json::to_string_pretty(data).map_err(|e| e.to_string())?;
    fs::write(&path, content).map_err(|e| e.to_string())
}

fn load_library_data() -> LibraryData {
    if let Some(path) = get_library_data_file() {
        if path.exists() {
            if let Ok(content) = fs::read_to_string(&path) {
                if let Ok(data) = serde_json::from_str(&content) {
                    return data;
                }
            }
        }
    }
    LibraryData::default()
}

#[tauri::command]
pub async fn get_profiles() -> Result<ProfilesData, String> {
    Ok(load_profiles_data())
}

#[tauri::command]
pub async fn create_profile(name: String, icon: Option<String>) -> Result<Profile, String> {
    let mut data = load_profiles_data();
    let now = now_timestamp();

    let profile = Profile {
        id: generate_id(),
        name,
        icon,
        mods: Vec::new(),
        created_at: now,
        updated_at: now,
        last_played: None,
    };

    data.profiles.push(profile.clone());

    if data.profiles.len() == 1 {
        data.active_profile_id = Some(profile.id.clone());
    }

    save_profiles_data(&data)?;
    Ok(profile)
}

#[tauri::command]
pub async fn update_profile(id: String, name: Option<String>, icon: Option<String>) -> Result<Profile, String> {
    let mut data = load_profiles_data();

    let profile = data.profiles.iter_mut()
        .find(|p| p.id == id)
        .ok_or("Profile not found")?;

    if let Some(new_name) = name {
        profile.name = new_name;
    }
    if let Some(new_icon) = icon {
        profile.icon = Some(new_icon);
    }
    profile.updated_at = now_timestamp();

    let profile = profile.clone();
    save_profiles_data(&data)?;
    Ok(profile)
}

#[tauri::command]
pub async fn delete_profile(id: String) -> Result<(), String> {
    let mut data = load_profiles_data();

    let initial_len = data.profiles.len();
    data.profiles.retain(|p| p.id != id);

    if data.profiles.len() == initial_len {
        return Err("Profile not found".to_string());
    }

    if data.active_profile_id.as_ref() == Some(&id) {
        data.active_profile_id = data.profiles.first().map(|p| p.id.clone());
    }

    save_profiles_data(&data)
}

#[tauri::command]
pub async fn set_active_profile(id: String) -> Result<(), String> {
    let mut data = load_profiles_data();

    if !data.profiles.iter().any(|p| p.id == id) {
        return Err("Profile not found".to_string());
    }

    data.active_profile_id = Some(id);
    save_profiles_data(&data)
}

#[tauri::command]
pub async fn add_mod_to_profile(profile_id: String, mod_id: String) -> Result<Profile, String> {
    let mut data = load_profiles_data();

    let profile = data.profiles.iter_mut()
        .find(|p| p.id == profile_id)
        .ok_or("Profile not found")?;

    if profile.mods.iter().any(|m| m.mod_id == mod_id) {
        return Err("Mod already in profile".to_string());
    }

    profile.mods.push(ProfileMod {
        mod_id,
        enabled: true,
    });
    profile.updated_at = now_timestamp();

    let profile = profile.clone();
    save_profiles_data(&data)?;
    Ok(profile)
}

#[tauri::command]
pub async fn remove_mod_from_profile(profile_id: String, mod_id: String) -> Result<Profile, String> {
    let mut data = load_profiles_data();

    let profile = data.profiles.iter_mut()
        .find(|p| p.id == profile_id)
        .ok_or("Profile not found")?;

    profile.mods.retain(|m| m.mod_id != mod_id);
    profile.updated_at = now_timestamp();

    let profile = profile.clone();
    save_profiles_data(&data)?;
    Ok(profile)
}

#[tauri::command]
pub async fn toggle_mod_in_profile(profile_id: String, mod_id: String) -> Result<Profile, String> {
    let mut data = load_profiles_data();

    let profile = data.profiles.iter_mut()
        .find(|p| p.id == profile_id)
        .ok_or("Profile not found")?;

    let profile_mod = profile.mods.iter_mut()
        .find(|m| m.mod_id == mod_id)
        .ok_or("Mod not in profile")?;

    profile_mod.enabled = !profile_mod.enabled;
    profile.updated_at = now_timestamp();

    let profile = profile.clone();
    save_profiles_data(&data)?;
    Ok(profile)
}

fn disable_beammp_mod(version: &str) -> Result<(), String> {
    let mods_path = get_beamng_mods_path(version).ok_or("Could not determine BeamNG mods path")?;

    let unpacked_path = mods_path.join("unpacked");
    let beammp_path = unpacked_path.join("beammp");
    let beammp_disabled_path = unpacked_path.join("beammp.disabled");

    if beammp_path.exists() {
        if beammp_disabled_path.exists() {
            fs::remove_dir_all(&beammp_disabled_path).ok();
        }
        fs::rename(&beammp_path, &beammp_disabled_path)
            .map_err(|e| format!("Failed to disable BeamMP mod: {}", e))?;
    }

    disable_beammp_zips(&mods_path);
    disable_beammp_zips(&mods_path.join("multiplayer"));

    Ok(())
}

fn enable_beammp_mod(version: &str) -> Result<(), String> {
    let mods_path = get_beamng_mods_path(version).ok_or("Could not determine BeamNG mods path")?;

    let unpacked_path = mods_path.join("unpacked");
    let beammp_path = unpacked_path.join("beammp");
    let beammp_disabled_path = unpacked_path.join("beammp.disabled");

    if beammp_disabled_path.exists() && !beammp_path.exists() {
        fs::rename(&beammp_disabled_path, &beammp_path)
            .map_err(|e| format!("Failed to enable BeamMP mod: {}", e))?;
    }

    enable_beammp_zips(&mods_path);
    enable_beammp_zips(&mods_path.join("multiplayer"));

    Ok(())
}

fn disable_beammp_zips(dir: &std::path::Path) {
    if !dir.exists() { return; }
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                let name = path.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
                if name.contains("beammp") && name.ends_with(".zip") {
                    fs::rename(&path, path.with_extension("zip.disabled")).ok();
                }
            }
        }
    }
}

fn enable_beammp_zips(dir: &std::path::Path) {
    if !dir.exists() { return; }
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                let name = path.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
                if name.contains("beammp") && name.ends_with(".zip.disabled") {
                    let enabled = path.with_file_name(
                        path.file_name().unwrap_or_default().to_string_lossy().replace(".zip.disabled", ".zip")
                    );
                    fs::rename(&path, enabled).ok();
                }
            }
        }
    }
}

#[tauri::command]
pub async fn sync_profile_to_beamng(profile_id: String, version: String) -> Result<(), String> {
    sync_profile_to_beamng_internal(profile_id, version, false).await
}

pub async fn sync_profile_to_beamng_internal(profile_id: String, version: String, for_multiplayer: bool) -> Result<(), String> {
    let profiles_data = load_profiles_data();
    let library_data = load_library_data();

    let profile = profiles_data.profiles.iter()
        .find(|p| p.id == profile_id)
        .ok_or("Profile not found")?;

    let mods_path = get_beamng_mods_path(&version).ok_or("Could not determine BeamNG mods path")?;
    let beamlore_mods_path = mods_path.join("beamlore");
    let library_dir = get_library_dir().ok_or("Could not determine library directory")?;

    if !beamlore_mods_path.exists() {
        fs::create_dir_all(&beamlore_mods_path).map_err(|e| e.to_string())?;
    }

    if for_multiplayer {
        enable_beammp_mod(&version)?;
    } else {
        disable_beammp_mod(&version)?;
    }

    crate::commands::bridge::ensure_companion_mod_installed_in_path(&mods_path).ok();

    if beamlore_mods_path.exists() {
        for entry in fs::read_dir(&beamlore_mods_path).map_err(|e| e.to_string())? {
            let entry = entry.map_err(|e| e.to_string())?;
            let path = entry.path();
            if path.is_file() {
                let file_name = path.file_name().unwrap_or_default().to_string_lossy();
                if file_name.ends_with(".zip") || file_name.ends_with(".zip.disabled") {
                    fs::remove_file(&path).map_err(|e| e.to_string())?;
                }
            }
        }
    }

    for profile_mod in &profile.mods {
        let library_mod = library_data.mods.iter()
            .find(|m| m.id == profile_mod.mod_id);

        if let Some(library_mod) = library_mod {
            let source = library_dir.join(&library_mod.file_name);
            if source.exists() {
                let dest_name = if profile_mod.enabled {
                    library_mod.file_name.clone()
                } else {
                    format!("{}.disabled", library_mod.file_name)
                };
                let dest = beamlore_mods_path.join(&dest_name);
                fs::copy(&source, &dest).map_err(|e| e.to_string())?;
            }
        }
    }

    let mut data = load_profiles_data();
    if let Some(profile) = data.profiles.iter_mut().find(|p| p.id == profile_id) {
        profile.last_played = Some(now_timestamp());
    }
    save_profiles_data(&data)?;

    Ok(())
}

#[cfg(any(target_os = "windows", test))]
fn output_contains_beamng_process(stdout: &str) -> bool {
    stdout.to_ascii_lowercase().contains("beamng.drive.x64.exe")
}

#[tauri::command]
pub async fn is_beamng_running() -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;

        tokio::task::spawn_blocking(|| {
            let output = std::process::Command::new("tasklist")
                .args(["/FI", "IMAGENAME eq BeamNG.drive.x64.exe", "/NH"])
                .creation_flags(CREATE_NO_WINDOW)
                .output()
                .map_err(|e| e.to_string())?;

            Ok(output_contains_beamng_process(&String::from_utf8_lossy(&output.stdout)))
        })
        .await
        .map_err(|e| e.to_string())?
    }

    #[cfg(target_os = "linux")]
    {
        tokio::task::spawn_blocking(|| {
            let output = std::process::Command::new("pgrep")
                .args(["-f", "BeamNG.drive"])
                .output()
                .map_err(|e| e.to_string())?;

            Ok(output.status.success())
        })
        .await
        .map_err(|e| e.to_string())?
    }

    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        Ok(false)
    }
}

fn find_beamng_executable() -> Option<PathBuf> {
    let possible_paths = [
        PathBuf::from("C:\\Program Files (x86)\\Steam\\steamapps\\common\\BeamNG.drive\\Bin64\\BeamNG.drive.x64.exe"),
        PathBuf::from("C:\\Program Files\\Steam\\steamapps\\common\\BeamNG.drive\\Bin64\\BeamNG.drive.x64.exe"),
        PathBuf::from("D:\\Steam\\steamapps\\common\\BeamNG.drive\\Bin64\\BeamNG.drive.x64.exe"),
        PathBuf::from("D:\\SteamLibrary\\steamapps\\common\\BeamNG.drive\\Bin64\\BeamNG.drive.x64.exe"),
        PathBuf::from("D:\\Games\\Steam\\steamapps\\common\\BeamNG.drive\\Bin64\\BeamNG.drive.x64.exe"),
        PathBuf::from("E:\\Steam\\steamapps\\common\\BeamNG.drive\\Bin64\\BeamNG.drive.x64.exe"),
        PathBuf::from("E:\\SteamLibrary\\steamapps\\common\\BeamNG.drive\\Bin64\\BeamNG.drive.x64.exe"),
        PathBuf::from("F:\\Steam\\steamapps\\common\\BeamNG.drive\\Bin64\\BeamNG.drive.x64.exe"),
        PathBuf::from("F:\\SteamLibrary\\steamapps\\common\\BeamNG.drive\\Bin64\\BeamNG.drive.x64.exe"),
    ];

    for path in &possible_paths {
        if path.exists() {
            return Some(path.clone());
        }
    }

    find_beamng_from_steam_libraries()
}

fn find_beamng_from_steam_libraries() -> Option<PathBuf> {
    let steam_path = PathBuf::from("C:\\Program Files (x86)\\Steam");
    let library_folders_path = steam_path.join("steamapps").join("libraryfolders.vdf");

    if !library_folders_path.exists() {
        return None;
    }

    let content = fs::read_to_string(&library_folders_path).ok()?;

    for line in content.lines() {
        let line = line.trim();
        if line.starts_with("\"path\"") {
            if let Some(start) = line.find("\"path\"") {
                let rest = &line[start + 6..];
                let parts: Vec<&str> = rest.split('"').collect();
                if parts.len() >= 2 {
                    let library_path = parts[1].replace("\\\\", "\\");
                    let exe_path = PathBuf::from(&library_path)
                        .join("steamapps")
                        .join("common")
                        .join("BeamNG.drive")
                        .join("Bin64")
                        .join("BeamNG.drive.x64.exe");

                    if exe_path.exists() {
                        return Some(exe_path);
                    }
                }
            }
        }
    }

    None
}

#[tauri::command]
pub async fn launch_beamng(app: tauri::AppHandle, profile_id: String, version: String) -> Result<(), String> {
    use crate::commands::bridge::{clear_beammp_connect_commands, install_companion_mod_internal};

    if is_beamng_running().await? {
        return Err("BeamNG is already running".to_string());
    }

    sync_profile_to_beamng(profile_id, version.clone()).await?;
    install_companion_mod_internal(&app)?;
    let _ = clear_beammp_connect_commands();

    let exe_path = find_beamng_executable()
        .ok_or("BeamNG.drive not found. Make sure it's installed via Steam.")?;

    std::process::Command::new(&exe_path)
        .spawn()
        .map_err(|e| format!("Failed to launch BeamNG: {}", e))?;

    Ok(())
}

#[tauri::command]
pub async fn get_sync_debug_info(profile_id: String, version: String) -> Result<String, String> {
    let profiles_data = load_profiles_data();
    let library_data = load_library_data();
    let library_dir = get_library_dir().ok_or("Could not determine library directory")?;
    let mods_path = get_beamng_mods_path(&version).ok_or("Could not determine BeamNG mods path")?;

    let profile = profiles_data.profiles.iter()
        .find(|p| p.id == profile_id)
        .ok_or("Profile not found")?;

    let mut info = String::new();
    info.push_str(&format!("Profile: {} ({})\n", profile.name, profile.id));
    info.push_str(&format!("Profile mods count: {}\n", profile.mods.len()));
    info.push_str(&format!("Library mods count: {}\n", library_data.mods.len()));
    info.push_str(&format!("Library dir: {:?}\n", library_dir));
    info.push_str(&format!("Library dir exists: {}\n", library_dir.exists()));
    info.push_str(&format!("BeamNG mods path: {:?}\n", mods_path));
    info.push_str(&format!("BeamNG mods path exists: {}\n", mods_path.exists()));

    info.push_str("\n--- Profile Mods ---\n");
    for pm in &profile.mods {
        let lib_mod = library_data.mods.iter().find(|m| m.id == pm.mod_id);
        if let Some(lm) = lib_mod {
            let source = library_dir.join(&lm.file_name);
            info.push_str(&format!("- {} (enabled: {})\n", lm.name, pm.enabled));
            info.push_str(&format!("  File: {}\n", lm.file_name));
            info.push_str(&format!("  Source exists: {}\n", source.exists()));
        } else {
            info.push_str(&format!("- [MISSING] mod_id: {}\n", pm.mod_id));
        }
    }

    info.push_str("\n--- BeamNG Mods Folder ---\n");
    if mods_path.exists() {
        if let Ok(entries) = fs::read_dir(&mods_path) {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                if name.ends_with(".zip") || name.ends_with(".zip.disabled") {
                    info.push_str(&format!("- {}\n", name));
                }
            }
        }
    } else {
        info.push_str("(folder does not exist)\n");
    }

    Ok(info)
}

#[tauri::command]
pub async fn export_profile(id: String, path: String, _include_mods: bool) -> Result<(), String> {
    use std::io::Write;
    use zip::write::SimpleFileOptions;

    let profiles_data = load_profiles_data();
    let library_data = load_library_data();
    let library_dir = get_library_dir().ok_or("Could not determine library directory")?;

    let profile = profiles_data.profiles.iter()
        .find(|p| p.id == id)
        .ok_or("Profile not found")?;

    let library_mods: Vec<_> = profile.mods.iter()
        .filter_map(|pm| library_data.mods.iter().find(|m| m.id == pm.mod_id).cloned())
        .collect();

    let export = BeamloreExport {
        version: "3.0".to_string(),
        export_type: ExportType::Profile,
        profile: Some(profile.clone()),
        library_mods: library_mods.clone(),
        created_at: now_timestamp(),
    };

    let file = fs::File::create(&path).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipWriter::new(file);
    let options = SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated);

    let manifest = serde_json::to_string_pretty(&export).map_err(|e| e.to_string())?;
    zip.start_file("manifest.json", options).map_err(|e| e.to_string())?;
    zip.write_all(manifest.as_bytes()).map_err(|e| e.to_string())?;

    for lib_mod in &library_mods {
        let mod_path = library_dir.join(&lib_mod.file_name);
        if mod_path.exists() {
            let mod_data = fs::read(&mod_path).map_err(|e| e.to_string())?;
            let entry_name = format!("mods/{}", lib_mod.file_name);
            zip.start_file(&entry_name, options).map_err(|e| e.to_string())?;
            zip.write_all(&mod_data).map_err(|e| e.to_string())?;
        }
    }

    zip.finish().map_err(|e| e.to_string())?;
    Ok(())
}

fn save_library_data(data: &LibraryData) -> Result<(), String> {
    let dir = get_beamlore_data_dir().ok_or("Could not determine data directory")?;
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    }

    let path = get_library_data_file().ok_or("Could not determine library file path")?;
    let content = serde_json::to_string_pretty(data).map_err(|e| e.to_string())?;
    fs::write(&path, content).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn import_beamlore_file(path: String) -> Result<Profile, String> {
    use std::io::Read;

    let file = fs::File::open(&path).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;

    let manifest: BeamloreExport = {
        let mut manifest_file = archive.by_name("manifest.json").map_err(|e| e.to_string())?;
        let mut content = String::new();
        manifest_file.read_to_string(&mut content).map_err(|e| e.to_string())?;
        serde_json::from_str(&content).map_err(|e| e.to_string())?
    };

    let profile = manifest.profile.ok_or("No profile in export file")?;
    let library_dir = get_library_dir().ok_or("Could not determine library directory")?;

    if !library_dir.exists() {
        fs::create_dir_all(&library_dir).map_err(|e| e.to_string())?;
    }

    let mut library_data = load_library_data();
    let now = now_timestamp();
    let mut id_map: std::collections::HashMap<String, String> = std::collections::HashMap::new();

    for lib_mod in &manifest.library_mods {
        let entry_name = format!("mods/{}", lib_mod.file_name);

        if let Ok(mut mod_file) = archive.by_name(&entry_name) {
            let mut dest_file_name = lib_mod.file_name.clone();
            let mut dest_path = library_dir.join(&dest_file_name);
            let mut counter = 1;
            while dest_path.exists() {
                let base = lib_mod.file_name.trim_end_matches(".zip");
                dest_file_name = format!("{}_{}.zip", base, counter);
                dest_path = library_dir.join(&dest_file_name);
                counter += 1;
            }

            let mut mod_data = Vec::new();
            mod_file.read_to_end(&mut mod_data).map_err(|e| e.to_string())?;
            fs::write(&dest_path, &mod_data).map_err(|e| e.to_string())?;

            let new_id = generate_id();
            id_map.insert(lib_mod.id.clone(), new_id.clone());

            library_data.mods.push(crate::models::LibraryMod {
                id: new_id,
                name: lib_mod.name.clone(),
                file_name: dest_file_name,
                size: mod_data.len() as u64,
                mod_type: lib_mod.mod_type.clone(),
                date_added: now,
                date_modified: now,
                source: lib_mod.source.clone(),
                registry_mod_id: lib_mod.registry_mod_id.clone(),
                registry_slug: lib_mod.registry_slug.clone(),
            });
        }
    }

    save_library_data(&library_data)?;

    let new_mods: Vec<ProfileMod> = profile.mods.iter()
        .filter_map(|pm| {
            id_map.get(&pm.mod_id).map(|new_id| ProfileMod {
                mod_id: new_id.clone(),
                enabled: pm.enabled,
            })
        })
        .collect();

    let new_profile = Profile {
        id: generate_id(),
        name: format!("{} (Imported)", profile.name),
        icon: profile.icon,
        mods: new_mods,
        created_at: now,
        updated_at: now,
        last_played: None,
    };

    let mut profiles_data = load_profiles_data();
    profiles_data.profiles.push(new_profile.clone());
    save_profiles_data(&profiles_data)?;

    Ok(new_profile)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_running_beamng_tasklist_output() {
        let running = "BeamNG.drive.x64.exe         12345 Console                    1  2,450,000 K\r\n";
        assert!(output_contains_beamng_process(running));

        let running_lower = "beamng.drive.x64.exe 9876 Console 1 1,024 K";
        assert!(output_contains_beamng_process(running_lower));

        let not_running = "INFO: No tasks are running which match the specified criteria.\r\n";
        assert!(!output_contains_beamng_process(not_running));
    }
}
