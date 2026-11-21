use crate::models::{ModInfo, ModPreview, ModType};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

const DISABLED_SUFFIX: &str = ".disabled";

fn get_beamng_base_path() -> Option<PathBuf> {
    dirs::data_local_dir().map(|p| p.join("BeamNG").join("BeamNG.drive"))
}

fn get_mods_path(_version: &str) -> Option<PathBuf> {
    get_beamng_base_path().map(|p| p.join("current").join("mods"))
}

fn file_name_to_display_name(file_name: &str) -> String {
    let name = file_name
        .trim_end_matches(".zip")
        .trim_end_matches(DISABLED_SUFFIX)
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

fn create_mod_id(path: &Path) -> String {
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};

    let mut hasher = DefaultHasher::new();
    path.to_string_lossy().hash(&mut hasher);
    format!("{:x}", hasher.finish())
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

fn path_to_mod_info(path: &Path) -> Option<ModInfo> {
    let metadata = fs::metadata(path).ok()?;
    let file_name = path.file_name()?.to_string_lossy().to_string();

    let is_disabled = file_name.ends_with(&format!(".zip{}", DISABLED_SUFFIX));
    let is_enabled_zip = file_name.ends_with(".zip") && !is_disabled;

    if !is_enabled_zip && !is_disabled {
        return None;
    }

    let size = metadata.len();
    let date_modified = metadata
        .modified()
        .ok()?
        .duration_since(UNIX_EPOCH)
        .ok()?
        .as_secs() as i64;
    let date_added = metadata
        .created()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(date_modified);

    let mod_type = detect_mod_type(path);

    Some(ModInfo {
        id: create_mod_id(path),
        name: file_name_to_display_name(&file_name),
        file_name: file_name.clone(),
        path: path.to_string_lossy().to_string(),
        size,
        enabled: is_enabled_zip,
        date_added,
        date_modified,
        mod_type,
    })
}

#[tauri::command]
pub async fn get_mods(version: String) -> Result<Vec<ModInfo>, String> {
    let mods_path = get_mods_path(&version).ok_or("Mods folder not found")?;

    if !mods_path.exists() {
        fs::create_dir_all(&mods_path).map_err(|e| e.to_string())?;
    }

    let mut mods: Vec<ModInfo> = fs::read_dir(&mods_path)
        .map_err(|e| e.to_string())?
        .filter_map(|entry| {
            let entry = entry.ok()?;
            path_to_mod_info(&entry.path())
        })
        .collect();

    mods.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));

    Ok(mods)
}

#[tauri::command]
pub async fn enable_mod(path: String) -> Result<ModInfo, String> {
    let path = PathBuf::from(&path);

    if !path.exists() {
        return Err("Mod file not found".to_string());
    }

    let file_name = path
        .file_name()
        .ok_or("Invalid path")?
        .to_string_lossy()
        .to_string();

    if !file_name.ends_with(&format!(".zip{}", DISABLED_SUFFIX)) {
        return Err("Mod is already enabled".to_string());
    }

    let new_name = file_name.trim_end_matches(DISABLED_SUFFIX);
    let new_path = path.with_file_name(new_name);

    fs::rename(&path, &new_path).map_err(|e| e.to_string())?;

    path_to_mod_info(&new_path).ok_or("Failed to read mod info".to_string())
}

#[tauri::command]
pub async fn disable_mod(path: String) -> Result<ModInfo, String> {
    let path = PathBuf::from(&path);

    if !path.exists() {
        return Err("Mod file not found".to_string());
    }

    let file_name = path
        .file_name()
        .ok_or("Invalid path")?
        .to_string_lossy()
        .to_string();

    if !file_name.ends_with(".zip") || file_name.ends_with(&format!(".zip{}", DISABLED_SUFFIX)) {
        return Err("Mod is already disabled".to_string());
    }

    let new_name = format!("{}{}", file_name, DISABLED_SUFFIX);
    let new_path = path.with_file_name(&new_name);

    fs::rename(&path, &new_path).map_err(|e| e.to_string())?;

    path_to_mod_info(&new_path).ok_or("Failed to read mod info".to_string())
}

#[tauri::command]
pub async fn delete_mod(path: String) -> Result<(), String> {
    let path = PathBuf::from(&path);

    if !path.exists() {
        return Err("Mod file not found".to_string());
    }

    fs::remove_file(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn preview_mod(file_path: String, version: String) -> Result<ModPreview, String> {
    let path = PathBuf::from(&file_path);

    if !path.exists() {
        return Err("File not found".to_string());
    }

    let file = fs::File::open(&path).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;

    let mut contents: Vec<String> = Vec::new();
    let mut has_vehicles = false;
    let mut has_levels = false;
    let mut has_ui = false;

    for i in 0..archive.len().min(100) {
        let file = archive.by_index(i).map_err(|e| e.to_string())?;
        let name = file.name().map_err(|e| e.to_string())?.to_string();
        contents.push(name.clone());

        if name.contains("/vehicles/") {
            has_vehicles = true;
        }
        if name.contains("/levels/") {
            has_levels = true;
        }
        if name.contains("/ui/") {
            has_ui = true;
        }
    }

    let mod_type = if has_vehicles && has_levels {
        ModType::Mixed
    } else if has_vehicles {
        ModType::Vehicle
    } else if has_levels {
        ModType::Map
    } else if has_ui {
        ModType::Ui
    } else {
        ModType::Unknown
    };

    let file_name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();

    let metadata = fs::metadata(&path).map_err(|e| e.to_string())?;
    let mods_path = get_mods_path(&version);
    let (has_conflict, existing_mod) = if let Some(mods_path) = mods_path {
        let potential_path = mods_path.join(&file_name);
        let disabled_path = mods_path.join(format!("{}{}", &file_name, DISABLED_SUFFIX));

        if potential_path.exists() {
            (true, path_to_mod_info(&potential_path))
        } else if disabled_path.exists() {
            (true, path_to_mod_info(&disabled_path))
        } else {
            (false, None)
        }
    } else {
        (false, None)
    };

    Ok(ModPreview {
        name: file_name_to_display_name(&file_name),
        file_name,
        size: metadata.len(),
        contents,
        mod_type,
        has_conflict,
        existing_mod,
    })
}

#[tauri::command]
pub async fn import_mod(source_path: String, version: String, replace: bool) -> Result<ModInfo, String> {
    let source = PathBuf::from(&source_path);

    if !source.exists() {
        return Err("Source file not found".to_string());
    }

    let mods_path = get_mods_path(&version).ok_or("Mods folder not found")?;

    if !mods_path.exists() {
        return Err("Mods folder does not exist".to_string());
    }

    let file_name = source
        .file_name()
        .ok_or("Invalid source path")?
        .to_string_lossy()
        .to_string();

    let dest_path = mods_path.join(&file_name);
    let disabled_path = mods_path.join(format!("{}{}", &file_name, DISABLED_SUFFIX));

    if dest_path.exists() || disabled_path.exists() {
        if replace {
            if dest_path.exists() {
                fs::remove_file(&dest_path).map_err(|e| e.to_string())?;
            }
            if disabled_path.exists() {
                fs::remove_file(&disabled_path).map_err(|e| e.to_string())?;
            }
        } else {
            return Err("A mod with this name already exists".to_string());
        }
    }

    fs::copy(&source, &dest_path).map_err(|e| e.to_string())?;

    path_to_mod_info(&dest_path).ok_or("Failed to read imported mod".to_string())
}
