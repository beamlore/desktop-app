use super::{game, logs, profiles};
use crate::archive::{self, SCAN};
use crate::core::*;
use crate::models::*;
use serde::Serialize;
use std::fs;
use std::io::{BufReader, Read};
use std::path::{Path, PathBuf};

fn index_file() -> Res<PathBuf> {
    Ok(data_dir()?.join("library.json"))
}

pub fn save(data: &LibraryData) -> Res<()> {
    write_json(&index_file()?, data)
}

pub fn save_thumb(id: &str, thumb: Option<(String, Vec<u8>)>) -> Option<String> {
    let (ext, bytes) = thumb?;
    let name = format!("{id}.{ext}");
    fs::write(sub_dir("thumbs").ok()?.join(&name), bytes).ok()?;
    Some(name)
}

/// Builds the library entry for an archive that already lies in the library.
pub fn describe(path: &Path, id: String, added: i64) -> Res<LibraryMod> {
    let file_name = path.file_name().unwrap_or_default().to_string_lossy().to_string();
    let facts = archive::read_facts(path)?;
    Ok(LibraryMod {
        name: facts.title.unwrap_or_else(|| archive::display_name(&file_name)),
        size: fs::metadata(path).map_err(err)?.len(),
        mod_type: facts.mod_type,
        date_added: added,
        author: facts.author,
        version: facts.version,
        thumb: save_thumb(&id, facts.thumb),
        scan: SCAN,
        missing: false,
        file_name,
        id,
    })
}

/// Loads the index and brings it in line with what is really on disk: archives
/// deleted by hand are flagged, archives dropped into the folder are added.
pub fn load() -> Res<LibraryData> {
    let mut data: LibraryData = read_json(&index_file()?)?;
    let dir = library_dir()?;
    let mut changed = reconcile(&mut data, &dir);
    for m in data.mods.iter_mut().filter(|m| !m.missing && m.scan < SCAN) {
        // Written by an older version: read type, author and picture again, keep the name
        if let Ok(fresh) = describe(&dir.join(&m.file_name), m.id.clone(), m.date_added) {
            *m = LibraryMod { name: std::mem::take(&mut m.name), ..fresh };
        }
        m.scan = SCAN;
        changed = true;
    }
    if changed {
        save(&data)?;
    }
    Ok(data)
}

fn reconcile(data: &mut LibraryData, dir: &Path) -> bool {
    let mut changed = false;
    for m in &mut data.mods {
        let missing = !dir.join(&m.file_name).is_file();
        changed |= missing != m.missing;
        m.missing = missing;
    }
    for entry in fs::read_dir(dir).into_iter().flatten().flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if !has_ext(&path, "zip") || data.mods.iter().any(|m| m.file_name.eq_ignore_ascii_case(&name)) {
            continue;
        }
        if let Ok(found) = describe(&path, new_id(), now()) {
            data.mods.push(found);
            changed = true;
        }
    }
    changed
}

#[tauri::command(async)]
pub fn get_library() -> Res<LibraryData> {
    let _guard = lock_store();
    load()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    file: String,
    library_mod: Option<LibraryMod>,
    /// The same archive was already in the library
    duplicate: bool,
    error: Option<String>,
}

fn same_content(a: &Path, b: &Path) -> bool {
    let open = |p| fs::File::open(p).map(BufReader::new);
    let (Ok(mut a), Ok(mut b)) = (open(a), open(b)) else { return false };
    let (mut x, mut y) = (vec![0; 1 << 16], vec![0; 1 << 16]);
    loop {
        let Ok(n) = a.read(&mut x) else { return false };
        if n == 0 {
            return matches!(b.read(&mut y), Ok(0));
        }
        if b.read_exact(&mut y[..n]).is_err() || x[..n] != y[..n] {
            return false;
        }
    }
}

fn import_one(source: &Path, data: &mut LibraryData, dir: &Path) -> Res<(LibraryMod, bool)> {
    if !source.is_file() {
        return Err("The file does not exist".into());
    }
    if !has_ext(source, "zip") {
        return Err("Only .zip mods can be added. Unpack other archives first".into());
    }
    let size = fs::metadata(source).map_err(err)?.len();
    if let Some(same) = data
        .mods
        .iter()
        .find(|m| m.size == size && !m.missing && same_content(source, &dir.join(&m.file_name)))
    {
        return Ok((same.clone(), true));
    }
    archive::open(source)?;
    let name = safe_file_name(&source.file_name().unwrap_or_default().to_string_lossy());

    // A flagged entry whose archive comes back is the same mod again
    let known = data.mods.iter().position(|m| m.missing && m.file_name.eq_ignore_ascii_case(&name));
    let dest = free_path(dir, &name);
    let part = dest.with_extension("part");
    fs::copy(source, &part).and_then(|_| fs::rename(&part, &dest)).map_err(|e| {
        let _ = fs::remove_file(&part);
        format!("Could not copy the mod: {e}")
    })?;
    let id = known.map_or_else(new_id, |i| data.mods[i].id.clone());
    let added = describe(&dest, id, now())?;
    match known {
        Some(i) => data.mods[i] = added.clone(),
        None => data.mods.push(added.clone()),
    }
    Ok((added, false))
}

/// Copies archives into the library. With `move_from_game`, originals that lie
/// in the game's own mods folder are removed afterwards, because the game would
/// load them in every profile.
#[tauri::command(async)]
pub fn import_mods(paths: Vec<String>, move_from_game: bool) -> Res<Vec<ImportResult>> {
    let _guard = lock_store();
    let mut data = load()?;
    let dir = library_dir()?;
    let game_mods = game::mods_dir().ok();
    let mut results = Vec::new();
    for raw in paths {
        let source = PathBuf::from(&raw);
        let file = source.file_name().unwrap_or_default().to_string_lossy().to_string();
        match import_one(&source, &mut data, &dir) {
            Ok((library_mod, duplicate)) => {
                save(&data)?;
                if move_from_game && game_mods.as_ref().is_some_and(|m| source.starts_with(m)) {
                    let _ = fs::remove_file(&source);
                }
                if !duplicate {
                    logs::info(format!("Added {}", library_mod.name));
                }
                results.push(ImportResult { file, library_mod: Some(library_mod), duplicate, error: None });
            }
            Err(e) => {
                logs::error(format!("Could not add {file}"), &e);
                results.push(ImportResult { file, library_mod: None, duplicate: false, error: Some(e) });
            }
        }
    }
    Ok(results)
}

#[tauri::command(async)]
pub fn rename_mod(id: String, name: String) -> Res<()> {
    let _guard = lock_store();
    let name = name.trim();
    if name.is_empty() {
        return Err("Enter a name".into());
    }
    let mut data = load()?;
    data.mods.iter_mut().find(|m| m.id == id).ok_or("Mod not found")?.name = name.into();
    save(&data)
}

#[tauri::command(async)]
pub fn delete_mods(ids: Vec<String>) -> Res<()> {
    let _guard = lock_store();
    let mut data = load()?;
    let dir = library_dir()?;
    for m in data.mods.iter().filter(|m| ids.contains(&m.id)) {
        match fs::remove_file(dir.join(&m.file_name)) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => {
                return Err(format!("Could not delete {}: {e}", m.name));
            }
            _ => logs::info(format!("Deleted {}", m.name)),
        }
        if let Some(t) = &m.thumb {
            let _ = fs::remove_file(sub_dir("thumbs")?.join(t));
        }
    }
    data.mods.retain(|m| !ids.contains(&m.id));
    save(&data)?;
    profiles::forget_mods(&ids)
}

#[tauri::command(async)]
pub fn reveal_mod(id: String) -> Res<()> {
    let _guard = lock_store();
    let data = load()?;
    let m = data.mods.iter().find(|m| m.id == id).ok_or("Mod not found")?;
    tauri_plugin_opener::reveal_item_in_dir(library_dir()?.join(&m.file_name)).map_err(err)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FoundMod {
    path: String,
    name: String,
    size: u64,
    mod_type: ModType,
    modified: i64,
    /// "downloads" or "game"
    origin: &'static str,
}

fn is_ours(name: &str) -> bool {
    let n = name.to_lowercase();
    n.contains("beammp") || n == bridge_zip()
}

fn bridge_zip() -> &'static str {
    super::bridge::ZIP_NAME
}

/// Mods that could be added: fresh downloads and archives in the game folder.
#[tauri::command(async)]
pub fn find_mods() -> Res<Vec<FoundMod>> {
    let library = {
        let _guard = lock_store();
        load()?
    };
    let mut places: Vec<(PathBuf, &'static str)> = Vec::new();
    if let Some(d) = dirs::download_dir() {
        places.push((d, "downloads"));
    }
    if let Ok(m) = game::mods_dir() {
        places.push((m.join("repo"), "game"));
        places.push((m, "game"));
    }
    let mut found = Vec::new();
    for (dir, origin) in places {
        for entry in fs::read_dir(dir).into_iter().flatten().flatten() {
            let path = entry.path();
            let file_name = entry.file_name().to_string_lossy().to_string();
            let Ok(meta) = entry.metadata() else { continue };
            if !meta.is_file() || !has_ext(&path, "zip") || is_ours(&file_name) {
                continue;
            }
            // Downloads are offered once; originals in the game folder stay listed,
            // since they load in every profile until they are moved
            if origin == "downloads" && library.mods.iter().any(|m| m.size == meta.len()) {
                continue;
            }
            let Ok(mut zip) = archive::open(&path) else { continue };
            let list = archive::entries(&mut zip);
            let mod_type = archive::classify(list.iter().map(|(_, n)| n.as_str()));
            if origin == "downloads" && mod_type == ModType::Unknown {
                continue;
            }
            found.push(FoundMod {
                name: archive::display_name(&file_name),
                path: path.to_string_lossy().to_string(),
                size: meta.len(),
                modified: modified_secs(&meta),
                mod_type,
                origin,
            });
        }
    }
    found.sort_by_key(|f| std::cmp::Reverse(f.modified));
    Ok(found)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::archive::tests::make_zip;

    fn folder() -> PathBuf {
        let d = std::env::temp_dir().join(format!("beamlore-lib-{}", new_id()));
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn follows_changes_made_outside_the_app() {
        let dir = folder();
        make_zip(&dir.join("a.zip"), &[("vehicles/x/a.jbeam", b"1")]);
        let mut data = LibraryData::default();
        assert!(reconcile(&mut data, &dir));
        assert_eq!((data.mods.len(), data.mods[0].missing), (1, false));
        assert!(!reconcile(&mut data, &dir));

        fs::remove_file(dir.join("a.zip")).unwrap();
        assert!(reconcile(&mut data, &dir));
        assert!(data.mods[0].missing);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn imports_once_and_restores_missing_mods() {
        let (src, dir) = (folder(), folder());
        let file = src.join("covet.zip");
        make_zip(&file, &[("vehicles/x/a.jbeam", b"1")]);
        let mut data = LibraryData::default();
        let (first, dup) = import_one(&file, &mut data, &dir).unwrap();
        assert!(!dup);
        assert!(import_one(&file, &mut data, &dir).unwrap().1);

        fs::remove_file(dir.join("covet.zip")).unwrap();
        reconcile(&mut data, &dir);
        let (again, dup) = import_one(&file, &mut data, &dir).unwrap();
        assert!(!dup);
        assert_eq!(again.id, first.id);
        assert_eq!(data.mods.len(), 1);

        fs::write(src.join("bad.zip"), "no zip").unwrap();
        assert!(import_one(&src.join("bad.zip"), &mut data, &dir).is_err());
        fs::remove_dir_all(src).unwrap();
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn reads_library_files_of_older_versions() {
        let old = r#"{"mods":[{"id":"1","name":"A","fileName":"a.zip","size":3,"modType":"unknown","dateAdded":1,"dateModified":1,"source":"registry","registryModId":"x","registrySlug":"y"}]}"#;
        let data: LibraryData = serde_json::from_str(old).unwrap();
        assert_eq!((data.mods[0].name.as_str(), data.mods[0].scan), ("A", 0));
    }
}
