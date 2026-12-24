//! Looks inside mod archives: what kind of mod it is, its name and picture.
use crate::core::{Res, err};
use crate::models::ModType;
use std::collections::BTreeSet;
use std::fs::File;
use std::io::Read;
use std::path::Path;
use zip::ZipArchive;

/// Raise when the reader learns something new, so known mods are read again.
pub const SCAN: u32 = 1;
const MAX_THUMB: u64 = 6 * 1024 * 1024;

#[derive(Debug, Default)]
pub struct ModFacts {
    pub mod_type: ModType,
    pub title: Option<String>,
    pub author: Option<String>,
    pub version: Option<String>,
    pub thumb: Option<(String, Vec<u8>)>,
}

pub fn open(path: &Path) -> Res<ZipArchive<File>> {
    ZipArchive::new(File::open(path).map_err(err)?).map_err(|_| "This file is not a readable zip archive".to_string())
}

/// All file entries, lower case with forward slashes, paired with their index.
pub fn entries(zip: &mut ZipArchive<File>) -> Vec<(usize, String)> {
    (0..zip.len())
        .filter_map(|i| {
            let f = zip.by_index_raw(i).ok()?;
            let name = f.name().ok()?.replace('\\', "/").to_lowercase();
            (!name.ends_with('/')).then_some((i, name.trim_start_matches('/').to_string()))
        })
        .collect()
}

pub fn classify<'a>(names: impl Iterator<Item = &'a str>) -> ModType {
    let (mut vehicle, mut map, mut ui, mut sound) = (false, false, false, false);
    for name in names {
        let folders: Vec<&str> = name.split('/').collect();
        // some authors wrap everything in one extra folder
        let root = |want: &str| folders.len() > 2 && (folders[0] == want || (folders.len() > 3 && folders[1] == want));
        vehicle |= root("vehicles");
        map |= root("levels");
        ui |= root("ui");
        sound |= (root("art") && name.contains("/sound")) || name.ends_with(".bank");
    }
    match (vehicle, map) {
        (true, true) => ModType::Mixed,
        (true, false) => ModType::Vehicle,
        (false, true) => ModType::Map,
        _ if ui => ModType::Ui,
        _ if sound => ModType::Sound,
        _ => ModType::Unknown,
    }
}

fn read_entry(zip: &mut ZipArchive<File>, index: usize, max: u64) -> Option<Vec<u8>> {
    let file = zip.by_index(index).ok()?;
    if file.size() > max {
        return None;
    }
    let mut buf = Vec::new();
    file.take(max).read_to_end(&mut buf).ok()?;
    Some(buf)
}

fn text(json: &serde_json::Value, keys: &[&str]) -> Option<String> {
    keys.iter()
        .find_map(|k| json.get(k)?.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty() && s.len() < 200)
}

pub fn read_facts(path: &Path) -> Res<ModFacts> {
    let mut zip = open(path)?;
    let list = entries(&mut zip);
    let mut facts = ModFacts { mod_type: classify(list.iter().map(|(_, n)| n.as_str())), ..Default::default() };

    // Mods from the official repository carry mod_info/<id>/info.json
    let info = list.iter().find(|(_, n)| n.starts_with("mod_info/") && n.ends_with("/info.json")).cloned();
    if let Some(json) = info
        .and_then(|(i, _)| read_entry(&mut zip, i, 1 << 20))
        .and_then(|b| serde_json::from_slice::<serde_json::Value>(&b).ok())
    {
        facts.title = text(&json, &["title", "name"]);
        facts.author = text(&json, &["username", "author", "authors"]);
        facts.version = text(&json, &["version_string", "version"]);
    }

    let is_image = |n: &str| [".jpg", ".jpeg", ".png", ".webp"].iter().any(|e| n.ends_with(e));
    let score = |n: &str| -> Option<u8> {
        if !is_image(n) {
            return None;
        }
        let file = n.rsplit('/').next()?;
        let depth = n.matches('/').count();
        match () {
            _ if n.starts_with("mod_info/") && file.starts_with("icon") => Some(3),
            _ if n.starts_with("mod_info/") => Some(2),
            _ if n.contains("levels/") && depth <= 3 && file.contains("preview") => Some(0),
            _ if n.contains("vehicles/") && depth <= 3 && file.starts_with("default.") => Some(1),
            _ if n.contains("vehicles/") && depth <= 3 => Some(4),
            _ => None,
        }
    };
    let mut pictures: Vec<_> = list.iter().filter_map(|(i, n)| Some((score(n)?, *i, n.clone()))).collect();
    pictures.sort();
    facts.thumb = pictures.into_iter().take(4).find_map(|(_, i, name)| {
        let ext = name.rsplit('.').next()?.to_string();
        Some((ext, read_entry(&mut zip, i, MAX_THUMB)?))
    });
    Ok(facts)
}

/// The game files an archive brings along. Two mods with a common file fight
/// over it in the game.
pub fn game_files(path: &Path) -> BTreeSet<String> {
    let Ok(mut zip) = open(path) else { return BTreeSet::new() };
    entries(&mut zip)
        .into_iter()
        .map(|(_, n)| n)
        .filter(|n| ["vehicles/", "levels/", "lua/", "ui/", "art/", "scripts/", "gameplay/"].iter().any(|r| n.starts_with(r)))
        .collect()
}

pub fn display_name(file_name: &str) -> String {
    let stem = file_name.strip_suffix(".zip").or_else(|| file_name.strip_suffix(".ZIP")).unwrap_or(file_name);
    stem.replace(['_', '-'], " ")
        .split_whitespace()
        .map(|w| {
            let mut c = w.chars();
            c.next().map(|f| f.to_uppercase().chain(c).collect::<String>()).unwrap_or_default()
        })
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use std::io::Write;

    pub fn make_zip(path: &Path, files: &[(&str, &[u8])]) {
        let mut zip = zip::ZipWriter::new(File::create(path).unwrap());
        for (name, data) in files {
            zip.start_file(*name, zip::write::SimpleFileOptions::default()).unwrap();
            zip.write_all(data).unwrap();
        }
        zip.finish().unwrap();
    }

    #[test]
    fn knows_the_mod_types() {
        let t = |n: &[&str]| classify(n.iter().copied());
        assert_eq!(t(&["vehicles/covet/covet.jbeam"]), ModType::Vehicle);
        assert_eq!(t(&["my mod/vehicles/covet/covet.jbeam"]), ModType::Vehicle);
        assert_eq!(t(&["levels/forest/info.json"]), ModType::Map);
        assert_eq!(t(&["levels/a/info.json", "vehicles/b/c.jbeam"]), ModType::Mixed);
        assert_eq!(t(&["ui/modules/apps/x/app.js"]), ModType::Ui);
        assert_eq!(t(&["art/sound/engine/x.ogg"]), ModType::Sound);
        assert_eq!(t(&["readme.txt", "vehicles.txt"]), ModType::Unknown);
    }

    #[test]
    fn reads_title_and_picture_even_behind_many_files() {
        let path = std::env::temp_dir().join(format!("beamlore-{}.zip", crate::core::new_id()));
        let names: Vec<String> = (0..80).map(|i| format!("readme/{i}.txt")).collect();
        let mut files: Vec<(&str, &[u8])> = names.iter().map(|n| (n.as_str(), b"x" as &[u8])).collect();
        files.push(("vehicles/covet/default.png", b"PNG"));
        files.push(("mod_info/M1/info.json", br#"{"title":"Rally Covet","username":"sam","version_string":"1.2"}"#));
        make_zip(&path, &files);
        let facts = read_facts(&path).unwrap();
        assert_eq!(facts.mod_type, ModType::Vehicle);
        assert_eq!(facts.title.as_deref(), Some("Rally Covet"));
        assert_eq!(facts.version.as_deref(), Some("1.2"));
        assert_eq!(facts.thumb, Some(("png".into(), b"PNG".to_vec())));
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn makes_names_readable() {
        assert_eq!(display_name("gravel_suspension-pack.zip"), "Gravel Suspension Pack");
    }
}
