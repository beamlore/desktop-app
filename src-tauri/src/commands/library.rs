use crate::models::{LibraryData, LibraryMod, ModSource, ModType};
use futures_util::StreamExt;
use serde::Deserialize;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

fn get_beamlore_data_dir() -> Option<PathBuf> {
    dirs::data_local_dir().map(|p| p.join("beamlore"))
}

fn get_library_dir() -> Option<PathBuf> {
    get_beamlore_data_dir().map(|p| p.join("library"))
}

fn get_library_data_file() -> Option<PathBuf> {
    get_beamlore_data_dir().map(|p| p.join("library.json"))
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

fn save_library_data(data: &LibraryData) -> Result<(), String> {
    let dir = get_beamlore_data_dir().ok_or("Could not determine data directory")?;
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    }

    let path = get_library_data_file().ok_or("Could not determine library file path")?;
    let content = serde_json::to_string_pretty(data).map_err(|e| e.to_string())?;
    fs::write(&path, content).map_err(|e| e.to_string())
}

fn detect_mod_type(path: &Path) -> ModType {
    let file = match fs::File::open(path) {
        Ok(f) => f,
        Err(_) => return ModType::Unknown,
    };

    let mut archive = match zip::ZipArchive::new(file) {
        Ok(a) => a,
        Err(_) => return ModType::Unknown,
    };

    let mut has_vehicles = false;
    let mut has_levels = false;
    let mut has_ui = false;

    for i in 0..archive.len().min(50) {
        let file = match archive.by_index(i) {
            Ok(f) => f,
            Err(_) => continue,
        };
        let Ok(raw_name) = file.name() else {
            continue;
        };
        let name = raw_name.to_lowercase();

        if name.contains("/vehicles/") || name.contains("\\vehicles\\") {
            has_vehicles = true;
        }
        if name.contains("/levels/") || name.contains("\\levels\\") {
            has_levels = true;
        }
        if name.contains("/ui/") || name.contains("\\ui\\") {
            has_ui = true;
        }
    }

    if has_vehicles && has_levels {
        ModType::Mixed
    } else if has_vehicles {
        ModType::Vehicle
    } else if has_levels {
        ModType::Map
    } else if has_ui {
        ModType::Ui
    } else {
        ModType::Unknown
    }
}

fn file_name_to_display_name(file_name: &str) -> String {
    let name = file_name
        .trim_end_matches(".zip")
        .trim_end_matches(".disabled")
        .trim_end_matches(".zip");

    name.replace('_', " ")
        .replace('-', " ")
        .split_whitespace()
        .map(|word| {
            let mut chars = word.chars();
            match chars.next() {
                None => String::new(),
                Some(first) => first.to_uppercase().chain(chars).collect(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

#[tauri::command]
pub async fn get_library() -> Result<LibraryData, String> {
    Ok(load_library_data())
}

#[tauri::command]
pub async fn import_to_library(source_path: String) -> Result<LibraryMod, String> {
    let source = PathBuf::from(&source_path);

    if !source.exists() {
        return Err("Source file not found".to_string());
    }

    let library_dir = get_library_dir().ok_or("Could not determine library directory")?;
    if !library_dir.exists() {
        fs::create_dir_all(&library_dir).map_err(|e| e.to_string())?;
    }

    let file_name = source
        .file_name()
        .ok_or("Invalid source path")?
        .to_string_lossy()
        .to_string();

    let mut dest_file_name = file_name.clone();
    let mut dest_path = library_dir.join(&dest_file_name);
    let mut counter = 1;
    while dest_path.exists() {
        let base = file_name.trim_end_matches(".zip");
        dest_file_name = format!("{}_{}.zip", base, counter);
        dest_path = library_dir.join(&dest_file_name);
        counter += 1;
    }

    let metadata = fs::metadata(&source).map_err(|e| e.to_string())?;
    let mod_type = detect_mod_type(&source);

    fs::copy(&source, &dest_path).map_err(|e| e.to_string())?;

    let now = now_timestamp();
    let library_mod = LibraryMod {
        id: generate_id(),
        name: file_name_to_display_name(&dest_file_name),
        file_name: dest_file_name,
        size: metadata.len(),
        mod_type,
        date_added: now,
        date_modified: now,
        source: ModSource::Local,
        registry_mod_id: None,
        registry_slug: None,
    };

    let mut data = load_library_data();
    data.mods.push(library_mod.clone());
    save_library_data(&data)?;

    Ok(library_mod)
}

#[tauri::command]
pub async fn delete_from_library(mod_id: String) -> Result<(), String> {
    let mut data = load_library_data();

    let mod_to_delete = data.mods.iter()
        .find(|m| m.id == mod_id)
        .cloned()
        .ok_or("Mod not found in library")?;

    let library_dir = get_library_dir().ok_or("Could not determine library directory")?;
    let file_path = library_dir.join(&mod_to_delete.file_name);
    if file_path.exists() {
        fs::remove_file(&file_path).map_err(|e| e.to_string())?;
    }

    data.mods.retain(|m| m.id != mod_id);
    save_library_data(&data)?;

    Ok(())
}

#[tauri::command]
pub async fn get_library_mod_path(mod_id: String) -> Result<String, String> {
    let data = load_library_data();
    let library_mod = data.mods.iter()
        .find(|m| m.id == mod_id)
        .ok_or("Mod not found in library")?;

    let library_dir = get_library_dir().ok_or("Could not determine library directory")?;
    let path = library_dir.join(&library_mod.file_name);

    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn open_library_folder() -> Result<(), String> {
    let library_dir = get_library_dir().ok_or("Could not determine library directory")?;

    if !library_dir.exists() {
        fs::create_dir_all(&library_dir).map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&library_dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&library_dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&library_dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegistryModMeta {
    pub mod_id: String,
    pub slug: String,
    pub name: String,
    pub mod_type: String,
}

fn string_to_mod_type(s: &str) -> ModType {
    match s.to_lowercase().as_str() {
        "vehicle" => ModType::Vehicle,
        "map" => ModType::Map,
        "ui" => ModType::Ui,
        "sound" => ModType::Sound,
        "mixed" => ModType::Mixed,
        _ => ModType::Unknown,
    }
}

#[tauri::command]
pub async fn download_and_import_mod(
    url: String,
    file_name: String,
    registry_meta: Option<RegistryModMeta>,
) -> Result<LibraryMod, String> {
    let library_dir = get_library_dir().ok_or("Could not determine library directory")?;
    if !library_dir.exists() {
        fs::create_dir_all(&library_dir).map_err(|e| e.to_string())?;
    }

    let temp_dir = get_beamlore_data_dir()
        .ok_or("Could not determine data directory")?
        .join("temp");
    if !temp_dir.exists() {
        fs::create_dir_all(&temp_dir).map_err(|e| e.to_string())?;
    }

    let temp_path = temp_dir.join(&file_name);

    let client = reqwest::Client::new();
    let response = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Failed to download: {}", e))?;

    if !response.status().is_success() {
        return Err(format!("Download failed: {}", response.status()));
    }

    let mut file = fs::File::create(&temp_path)
        .map_err(|e| format!("Failed to create temp file: {}", e))?;

    let mut stream = response.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| format!("Error reading download stream: {}", e))?;
        file.write_all(&chunk)
            .map_err(|e| format!("Error writing to file: {}", e))?;
    }

    drop(file);

    let mut dest_file_name = file_name.clone();
    let mut dest_path = library_dir.join(&dest_file_name);
    let mut counter = 1;
    while dest_path.exists() {
        let base = file_name.trim_end_matches(".zip");
        dest_file_name = format!("{}_{}.zip", base, counter);
        dest_path = library_dir.join(&dest_file_name);
        counter += 1;
    }

    fs::rename(&temp_path, &dest_path)
        .or_else(|_| fs::copy(&temp_path, &dest_path).and_then(|_| fs::remove_file(&temp_path)))
        .map_err(|e| format!("Failed to move to library: {}", e))?;

    let metadata = fs::metadata(&dest_path).map_err(|e| e.to_string())?;

    let (mod_type, source, registry_mod_id, registry_slug, display_name) = match &registry_meta {
        Some(meta) => (
            string_to_mod_type(&meta.mod_type),
            ModSource::Registry,
            Some(meta.mod_id.clone()),
            Some(meta.slug.clone()),
            meta.name.clone(),
        ),
        None => (
            detect_mod_type(&dest_path),
            ModSource::Local,
            None,
            None,
            file_name_to_display_name(&dest_file_name),
        ),
    };

    let now = now_timestamp();
    let library_mod = LibraryMod {
        id: generate_id(),
        name: display_name,
        file_name: dest_file_name,
        size: metadata.len(),
        mod_type,
        date_added: now,
        date_modified: now,
        source,
        registry_mod_id,
        registry_slug,
    };

    let mut data = load_library_data();
    data.mods.push(library_mod.clone());
    save_library_data(&data)?;

    Ok(library_mod)
}
