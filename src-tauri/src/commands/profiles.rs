use super::{game, library, logs};
use crate::archive;
use crate::core::*;
use crate::models::*;
use serde::Serialize;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

fn index_file() -> Res<PathBuf> {
    Ok(data_dir()?.join("profiles.json"))
}

fn blank(name: &str) -> Profile {
    let t = now();
    Profile { id: new_id(), name: name.into(), created_at: t, updated_at: t, ..Default::default() }
}

/// There is always at least one profile and one of them is active.
pub fn load() -> Res<ProfilesData> {
    let mut data: ProfilesData = read_json(&index_file()?)?;
    let mut changed = false;
    if data.profiles.is_empty() {
        data.profiles.push(blank("My mods"));
        changed = true;
    }
    if !data.profiles.iter().any(|p| Some(&p.id) == data.active_profile_id.as_ref()) {
        data.active_profile_id = Some(data.profiles[0].id.clone());
        changed = true;
    }
    if changed {
        save(&data)?;
    }
    Ok(data)
}

fn save(data: &ProfilesData) -> Res<()> {
    write_json(&index_file()?, data)
}

fn change<T>(edit: impl FnOnce(&mut ProfilesData) -> Res<T>) -> Res<T> {
    let _guard = lock_store();
    let mut data = load()?;
    let out = edit(&mut data)?;
    save(&data)?;
    Ok(out)
}

fn find<'a>(data: &'a mut ProfilesData, id: &str) -> Res<&'a mut Profile> {
    data.profiles.iter_mut().find(|p| p.id == id).ok_or("Profile not found".into())
}

fn clean_name(name: &str) -> Res<String> {
    let name = name.trim();
    if name.is_empty() { Err("Enter a name".into()) } else { Ok(name.chars().take(60).collect()) }
}

/// Caller holds the store lock.
pub fn forget_mods(ids: &[String]) -> Res<()> {
    let mut data = load()?;
    for p in &mut data.profiles {
        p.mods.retain(|m| !ids.contains(&m.mod_id));
    }
    save(&data)
}

#[tauri::command(async)]
pub fn get_profiles() -> Res<ProfilesData> {
    let _guard = lock_store();
    load()
}

/// `copy_from` duplicates the mods of another profile.
#[tauri::command(async)]
pub fn create_profile(name: String, copy_from: Option<String>) -> Res<Profile> {
    change(|data| {
        let mut p = blank(&clean_name(&name)?);
        if let Some(id) = copy_from {
            p.mods = find(data, &id)?.mods.clone();
        }
        data.profiles.push(p.clone());
        Ok(p)
    })
}

#[tauri::command(async)]
pub fn rename_profile(id: String, name: String) -> Res<()> {
    change(|data| {
        find(data, &id)?.name = clean_name(&name)?;
        Ok(())
    })
}

#[tauri::command(async)]
pub fn delete_profile(id: String) -> Res<()> {
    change(|data| {
        data.profiles.retain(|p| p.id != id);
        if data.active_profile_id.as_deref() == Some(&id) {
            data.active_profile_id = data.profiles.first().map(|p| p.id.clone());
        }
        Ok(())
    })
}

#[tauri::command(async)]
pub fn set_active_profile(id: String) -> Res<()> {
    change(|data| {
        find(data, &id)?;
        data.active_profile_id = Some(id);
        Ok(())
    })
}

/// `state`: "on", "off", or "out" to take the mods out of the profile.
#[tauri::command(async)]
pub fn set_profile_mods(id: String, mod_ids: Vec<String>, state: String) -> Res<Profile> {
    change(|data| {
        let p = find(data, &id)?;
        apply(p, &mod_ids, &state);
        Ok(p.clone())
    })
}

fn apply(p: &mut Profile, mod_ids: &[String], state: &str) {
    if state == "out" {
        p.mods.retain(|m| !mod_ids.contains(&m.mod_id));
    } else {
        for id in mod_ids {
            let enabled = state == "on";
            match p.mods.iter_mut().find(|m| &m.mod_id == id) {
                Some(m) => m.enabled = enabled,
                None => p.mods.push(ProfileMod { mod_id: id.clone(), enabled }),
            }
        }
    }
    p.updated_at = now();
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Conflict {
    mods: [String; 2],
    files: usize,
    example: String,
}

/// Pairs of enabled mods that bring the same game file.
#[tauri::command(async)]
pub fn find_conflicts(id: String) -> Res<Vec<Conflict>> {
    let (mods, dir) = {
        let _guard = lock_store();
        (enabled_mods(&id)?.0, library_dir()?)
    };
    let mut owner: HashMap<String, usize> = HashMap::new();
    let mut pairs: BTreeMap<(usize, usize), (usize, String)> = BTreeMap::new();
    for (i, m) in mods.iter().enumerate() {
        for file in archive::game_files(&dir.join(&m.file_name)) {
            if let Some(&first) = owner.get(&file) {
                pairs.entry((first, i)).or_insert((0, file)).0 += 1;
            } else {
                owner.insert(file, i);
            }
        }
    }
    Ok(pairs
        .into_iter()
        .map(|((a, b), (files, example))| Conflict { mods: [mods[a].id.clone(), mods[b].id.clone()], files, example })
        .collect())
}

/// Enabled mods of a profile that exist, and the names of those that do not.
fn enabled_mods(id: &str) -> Res<(Vec<LibraryMod>, Vec<String>)> {
    let lib = library::load()?;
    let mut data = load()?;
    let p = find(&mut data, id)?;
    let (mut here, mut gone) = (Vec::new(), Vec::new());
    for pm in p.mods.iter().filter(|m| m.enabled) {
        match lib.mods.iter().find(|m| m.id == pm.mod_id) {
            Some(m) if !m.missing => here.push(m.clone()),
            Some(m) => gone.push(m.name.clone()),
            None => {}
        }
    }
    Ok((here, gone))
}

/// Makes `dest` hold exactly the given archives. Hard links make this instant
/// and cost no disk space; across drives it copies.
fn link_mods(files: &[String], from: &Path, dest: &Path) -> Res<()> {
    fs::create_dir_all(dest).map_err(err)?;
    let wanted: HashSet<String> = files.iter().map(|f| f.to_lowercase()).collect();
    for entry in fs::read_dir(dest).map_err(err)?.flatten() {
        let name = entry.file_name().to_string_lossy().to_lowercase();
        let is_mod = name.ends_with(".zip") || name.ends_with(".zip.disabled");
        if is_mod && !wanted.contains(&name) {
            fs::remove_file(entry.path()).map_err(|e| format!("Could not remove {name} from the game: {e}"))?;
        }
    }
    for file in files {
        let (src, dst) = (from.join(file), dest.join(file));
        let meta = fs::metadata(&src).map_err(err)?;
        if let Ok(old) = fs::metadata(&dst) {
            if old.len() == meta.len() && modified_secs(&old) == modified_secs(&meta) {
                continue;
            }
            fs::remove_file(&dst).map_err(err)?;
        }
        if fs::hard_link(&src, &dst).is_err() {
            fs::copy(&src, &dst).map_err(|e| format!("Could not copy {file} into the game: {e}"))?;
        }
    }
    Ok(())
}

#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncReport {
    pub mods: usize,
    pub missing: Vec<String>,
    /// The game never ran before, so no mods could be handed over
    pub first_start: bool,
}

/// Puts the profile's enabled mods into the game.
pub fn sync(id: &str, multiplayer: bool) -> Res<SyncReport> {
    let _guard = lock_store();
    let (mods, missing) = enabled_mods(id)?;
    let game_mods = game::mods_dir()?;
    super::beammp::set_enabled(&game_mods, multiplayer)?;
    let files: Vec<String> = mods.iter().map(|m| m.file_name.clone()).collect();
    link_mods(&files, &library_dir()?, &game_mods.join("beamlore"))?;
    super::bridge::switch_on(&game_mods);

    let mut data = load()?;
    let profile = find(&mut data, id)?;
    profile.last_played = Some(now());
    let name = profile.name.clone();
    save(&data)?;
    super::bridge::write_profile(&name, files.len())?;
    Ok(SyncReport { mods: files.len(), missing, first_start: false })
}

#[tauri::command(async)]
pub fn export_profile(id: String, path: String) -> Res<()> {
    let (profile, mods) = {
        let _guard = lock_store();
        let lib = library::load()?;
        let mut data = load()?;
        let p = find(&mut data, &id)?.clone();
        let mods: Vec<_> = p
            .mods
            .iter()
            .filter_map(|pm| lib.mods.iter().find(|m| m.id == pm.mod_id && !m.missing).cloned())
            .collect();
        (p, mods)
    };
    let part = PathBuf::from(format!("{path}.part"));
    write_export(&profile, &mods, &library_dir()?, &part)
        .and_then(|()| fs::rename(&part, &path).map_err(err))
        .inspect_err(|_| {
            let _ = fs::remove_file(&part);
        })?;
    logs::info(format!("Exported profile {}", profile.name));
    Ok(())
}

fn write_export(profile: &Profile, mods: &[LibraryMod], dir: &Path, to: &Path) -> Res<()> {
    // Mods are zips already, packing them again only costs time
    let stored = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Stored)
        .large_file(true);
    let mut zip = zip::ZipWriter::new(fs::File::create(to).map_err(err)?);
    let manifest = ProfileExport {
        version: "3.0".into(),
        export_type: "profile".into(),
        profile: Some(profile.clone()),
        library_mods: mods.to_vec(),
        created_at: now(),
    };
    zip.start_file("manifest.json", stored).map_err(err)?;
    zip.write_all(&serde_json::to_vec_pretty(&manifest).map_err(err)?).map_err(err)?;
    for m in mods {
        zip.start_file(format!("mods/{}", m.file_name), stored).map_err(err)?;
        let mut file = fs::File::open(dir.join(&m.file_name)).map_err(err)?;
        std::io::copy(&mut file, &mut zip).map_err(err)?;
    }
    zip.finish().map_err(err)?;
    Ok(())
}

#[tauri::command(async)]
pub fn import_profile(path: String) -> Res<Profile> {
    let _guard = lock_store();
    let mut lib = library::load()?;
    let known: HashSet<String> = lib.mods.iter().map(|m| m.id.clone()).collect();
    let result = read_export(Path::new(&path), &library_dir()?, &mut lib);
    if result.is_err() {
        // take back what a broken file has already put into the library
        for m in lib.mods.iter().filter(|m| !known.contains(&m.id)) {
            let _ = fs::remove_file(library_dir()?.join(&m.file_name));
        }
    }
    let profile = result?;
    library::save(&lib)?;
    let mut data = load()?;
    data.profiles.push(profile.clone());
    save(&data)?;
    logs::info(format!("Imported profile {}", profile.name));
    Ok(profile)
}

fn read_export(path: &Path, dir: &Path, lib: &mut LibraryData) -> Res<Profile> {
    let mut zip = archive::open(path)?;
    let manifest: ProfileExport = {
        let mut text = String::new();
        zip.by_name("manifest.json")
            .map_err(|_| "This is not a Beamlore profile")?
            .read_to_string(&mut text)
            .map_err(err)?;
        serde_json::from_str(&text).map_err(|e| format!("The profile file is damaged: {e}"))?
    };
    let source = manifest.profile.ok_or("The file contains no profile")?;
    let mut ids: HashMap<String, String> = HashMap::new();
    for m in &manifest.library_mods {
        // Same archive already here: use it instead of a second copy
        if let Some(same) = lib.mods.iter().find(|l| !l.missing && l.size == m.size && l.file_name == m.file_name) {
            ids.insert(m.id.clone(), same.id.clone());
            continue;
        }
        let Ok(mut entry) = zip.by_name(&format!("mods/{}", m.file_name)) else { continue };
        let mut name = safe_file_name(&m.file_name);
        if !name.to_lowercase().ends_with(".zip") {
            name.push_str(".zip");
        }
        let dest = free_path(dir, &name);
        let mut file = fs::File::create(&dest).map_err(err)?;
        let copied = std::io::copy(&mut entry, &mut file).map_err(err);
        drop(file);
        match copied.and_then(|_| library::describe(&dest, new_id(), now())) {
            Ok(added) => {
                ids.insert(m.id.clone(), added.id.clone());
                lib.mods.push(LibraryMod { name: m.name.clone(), ..added });
            }
            Err(e) => {
                let _ = fs::remove_file(&dest);
                return Err(format!("{} in the profile is damaged: {e}", m.name));
            }
        }
    }
    let mut profile = blank(&clean_name(&source.name)?);
    profile.mods = source
        .mods
        .iter()
        .filter_map(|m| Some(ProfileMod { mod_id: ids.get(&m.mod_id)?.clone(), enabled: m.enabled }))
        .collect();
    Ok(profile)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::archive::tests::make_zip;

    fn folder() -> PathBuf {
        let d = std::env::temp_dir().join(format!("beamlore-prof-{}", new_id()));
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn switches_mods_on_off_and_out() {
        let mut p = blank("x");
        let ids = vec!["a".to_string(), "b".to_string()];
        apply(&mut p, &ids, "on");
        apply(&mut p, &ids[..1], "off");
        assert_eq!(p.mods.iter().map(|m| m.enabled).collect::<Vec<_>>(), [false, true]);
        apply(&mut p, &ids[..1], "out");
        assert_eq!(p.mods.len(), 1);
    }

    #[test]
    fn game_folder_matches_the_profile_and_keeps_the_library() {
        let (lib, game) = (folder(), folder());
        for n in ["a.zip", "b.zip"] {
            make_zip(&lib.join(n), &[("vehicles/x/a", n.as_bytes())]);
        }
        fs::write(game.join("old.zip"), "old").unwrap();
        fs::write(game.join("old2.zip.disabled"), "old").unwrap();
        fs::write(game.join("notes.txt"), "keep").unwrap();
        link_mods(&["a.zip".into(), "b.zip".into()], &lib, &game).unwrap();
        assert!(game.join("a.zip").exists() && game.join("b.zip").exists());
        assert!(!game.join("old.zip").exists() && !game.join("old2.zip.disabled").exists());
        assert!(game.join("notes.txt").exists());
        link_mods(&["b.zip".into()], &lib, &game).unwrap();
        assert!(!game.join("a.zip").exists() && lib.join("a.zip").exists());
        fs::remove_dir_all(lib).unwrap();
        fs::remove_dir_all(game).unwrap();
    }

    #[test]
    fn a_profile_survives_export_and_import() {
        let (from, to) = (folder(), folder());
        make_zip(&from.join("covet.zip"), &[("vehicles/x/a.jbeam", b"1")]);
        let m = library::describe(&from.join("covet.zip"), "m1".into(), 1).unwrap();
        let mut p = blank("Rally");
        apply(&mut p, &["m1".into()], "off");
        let file = from.join("rally.beamlore");
        write_export(&p, std::slice::from_ref(&m), &from, &file).unwrap();

        let mut lib = LibraryData::default();
        let back = read_export(&file, &to, &mut lib).unwrap();
        assert_eq!(back.name, "Rally");
        assert_eq!(back.mods.len(), 1);
        assert!(!back.mods[0].enabled);
        assert_eq!(back.mods[0].mod_id, lib.mods[0].id);
        assert!(to.join("covet.zip").exists());
        // importing twice does not store the archive twice
        read_export(&file, &to, &mut lib).unwrap();
        assert_eq!(lib.mods.len(), 1);
        fs::remove_dir_all(from).unwrap();
        fs::remove_dir_all(to).unwrap();
    }
}
