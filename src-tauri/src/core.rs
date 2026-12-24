//! Shared helpers: where things live, how they are stored, and safe names.
use serde::{Serialize, de::DeserializeOwned};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};
use std::time::{SystemTime, UNIX_EPOCH};

pub type Res<T> = Result<T, String>;

pub fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

/// Every read-change-write of our data files happens under this lock.
pub fn lock_store() -> MutexGuard<'static, ()> {
    static LOCK: Mutex<()> = Mutex::new(());
    LOCK.lock().unwrap_or_else(|e| e.into_inner())
}

pub fn data_dir() -> Res<PathBuf> {
    let dir = dirs::data_local_dir()
        .ok_or("Could not find the local app data folder")?
        .join("beamlore");
    fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir)
}

pub fn sub_dir(name: &str) -> Res<PathBuf> {
    let dir = data_dir()?.join(name);
    fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir)
}

pub fn library_dir() -> Res<PathBuf> {
    sub_dir("library")
}

pub fn now() -> i64 {
    now_millis() / 1000
}

pub fn now_millis() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}

pub fn modified_secs(meta: &fs::Metadata) -> i64 {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |d| d.as_secs() as i64)
}

pub fn new_id() -> String {
    format!("{:016x}", rand::random::<u64>())
}

/// Reads JSON. A missing file gives the default. A broken file is an error and
/// is kept, so that a later save can never wipe data that might be rescued.
pub fn read_json<T: DeserializeOwned + Default>(path: &Path) -> Res<T> {
    let text = match fs::read_to_string(path) {
        Ok(t) => t,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(T::default()),
        Err(e) => return Err(format!("Could not read {}: {e}", path.display())),
    };
    if text.trim().is_empty() {
        return Ok(T::default());
    }
    serde_json::from_str(&text).map_err(|e| format!("{} is damaged: {e}", path.display()))
}

/// Writes next to the target and renames, so a crash never leaves half a file.
pub fn write_atomic(path: &Path, bytes: &[u8]) -> Res<()> {
    let mut tmp = path.as_os_str().to_owned();
    tmp.push(".tmp");
    let tmp = PathBuf::from(tmp);
    fs::write(&tmp, bytes).map_err(err)?;
    fs::rename(&tmp, path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        err(e)
    })
}

pub fn write_json<T: Serialize>(path: &Path, value: &T) -> Res<()> {
    write_atomic(path, &serde_json::to_vec_pretty(value).map_err(err)?)
}

/// Reduces any name from outside to a plain file name that is valid on Windows.
pub fn safe_file_name(raw: &str) -> String {
    let base = raw.rsplit(['/', '\\']).next().unwrap_or_default();
    let clean: String = base
        .chars()
        .map(|c| if c.is_control() || "<>:\"|?*".contains(c) { '_' } else { c })
        .collect();
    let clean = clean.trim().trim_end_matches('.').trim_start_matches('.');
    if clean.is_empty() { "mod.zip".into() } else { clean.into() }
}

/// First free path in `dir`: name.zip, name_1.zip, name_2.zip ...
pub fn free_path(dir: &Path, file_name: &str) -> PathBuf {
    let (stem, ext) = match file_name.rsplit_once('.') {
        Some((s, e)) => (s, format!(".{e}")),
        None => (file_name, String::new()),
    };
    let mut path = dir.join(file_name);
    let mut n = 1;
    while path.exists() {
        path = dir.join(format!("{stem}_{n}{ext}"));
        n += 1;
    }
    path
}

pub fn has_ext(path: &Path, ext: &str) -> bool {
    path.extension().is_some_and(|e| e.eq_ignore_ascii_case(ext))
}

pub fn open_folder(path: &Path) -> Res<()> {
    fs::create_dir_all(path).map_err(err)?;
    tauri_plugin_opener::open_path(path, None::<&str>).map_err(err)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_from_outside_cannot_leave_the_folder() {
        assert_eq!(safe_file_name("../../Windows/evil.zip"), "evil.zip");
        assert_eq!(safe_file_name("..\\..\\evil.zip"), "evil.zip");
        assert_eq!(safe_file_name("C:evil.zip"), "C_evil.zip");
        assert_eq!(safe_file_name(".."), "mod.zip");
    }

    #[test]
    fn damaged_json_is_an_error_not_empty_data() {
        let path = std::env::temp_dir().join(format!("beamlore-{}.json", new_id()));
        fs::write(&path, "{ nope").unwrap();
        assert!(read_json::<Vec<String>>(&path).is_err());
        fs::remove_file(&path).unwrap();
        assert!(read_json::<Vec<String>>(&path).unwrap().is_empty());
    }

    #[test]
    fn finds_a_free_name() {
        let dir = std::env::temp_dir().join(format!("beamlore-{}", new_id()));
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("a.b.zip"), "").unwrap();
        assert_eq!(free_path(&dir, "a.b.zip"), dir.join("a.b_1.zip"));
        fs::remove_dir_all(&dir).unwrap();
    }
}
