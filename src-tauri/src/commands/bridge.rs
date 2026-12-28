//! Talks to the companion mod in the game through two small JSON files.
use super::game;
use crate::core::*;
use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

pub const ZIP_NAME: &str = "beamlore_companion.zip";
const STALE_MS: i64 = 6000;

macro_rules! bundled {
    ($($path:literal => $file:literal),* $(,)?) => { &[$(($path, include_bytes!(concat!("../../src-mod/", $file)))),*] };
}
const FILES: &[(&str, &[u8])] = bundled! {
    "info.json" => "info.json",
    "scripts/beamlore_companion/modScript.lua" => "modScript.lua",
    "lua/ge/extensions/beamlore/bridge.lua" => "lua/ge/extensions/beamlore/bridge.lua",
    "lua/ge/extensions/beamlore/drive.lua" => "lua/ge/extensions/beamlore/drive.lua",
    "lua/ge/extensions/core/input/actions/beamlore.json" => "lua/ge/extensions/core/input/actions/beamlore.json",
    "settings/inputmaps/keyboard_beamlore.json" => "settings/inputmaps/keyboard_beamlore.json",
    "ui/ui-vue/mods/beamlore/index.js" => "ui/ui-vue/mods/beamlore/index.js",
    "ui/ui-vue/mods/beamlore/saira.ttf" => "../../brand/fonts/Saira.ttf",
    "ui/ui-vue/mods/beamlore/OFL-Saira.txt" => "../../brand/fonts/OFL-Saira.txt",
};

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct LevelInfo {
    pub name: Option<String>,
    pub is_loaded: bool,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct VehicleInfo {
    pub name: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct MultiplayerInfo {
    pub is_online: bool,
    pub is_connecting: bool,
    /// The game was started through BeamMP
    pub beammp_loaded: bool,
    pub server_name: Option<String>,
    pub players: Option<u32>,
    pub max_players: Option<u32>,
    ping: Option<u32>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Session {
    pub distance: f64,
    top_speed: f64,
    pub crashes: f64,
    hardest: f64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Drive {
    pub session: Session,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct GameStatus {
    pub connected: bool,
    timestamp: i64,
    game_state: Option<String>,
    pub level: Option<LevelInfo>,
    pub vehicle: Option<VehicleInfo>,
    pub multiplayer: Option<MultiplayerInfo>,
    pub drive: Option<Drive>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Server {
    ip: String,
    port: u16,
    name: Option<String>,
}

#[derive(Serialize, Deserialize)]
struct Command {
    id: String,
    #[serde(rename = "type")]
    kind: String,
    payload: serde_json::Value,
}

#[derive(Default, Serialize, Deserialize)]
struct CommandsFile {
    timestamp: i64,
    commands: Vec<Command>,
}

fn bridge_dir() -> Res<PathBuf> {
    let dir = game::user_dir()?.join("beamlore");
    std::fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir)
}

/// The latest report of the game, or nothing when it is old or half written.
pub fn status() -> Option<GameStatus> {
    let s: GameStatus = read_json(&game::user_dir().ok()?.join("beamlore").join("status.json")).ok()?;
    (s.connected && now_millis() - s.timestamp <= STALE_MS).then_some(s)
}

fn queue(kind: &str, payload: serde_json::Value) -> Res<()> {
    let _guard = lock_store();
    let path = bridge_dir()?.join("commands.json");
    let mut file: CommandsFile = read_json(&path).unwrap_or_default();
    file.commands.retain(|c| c.kind != kind);
    file.commands.push(Command { id: new_id(), kind: kind.into(), payload });
    file.timestamp = now_millis();
    write_json(&path, &file)
}

pub fn queue_connect(server: Server) -> Res<()> {
    queue("beammp_connect", serde_json::to_value(server).map_err(err)?)
}

/// The mod puts the picture on the headset once the game is up.
pub fn queue_vr() -> Res<()> {
    queue("start_vr", serde_json::json!({}))
}

/// Lets the mod greet with the name of the profile.
pub fn write_profile(name: &str, mods: usize) -> Res<()> {
    write_json(&bridge_dir()?.join("profile.json"), &serde_json::json!({ "name": name, "mods": mods }))
}

/// How many mods the last launch handed to the game
pub fn loaded_mods() -> u64 {
    let read = || read_json::<serde_json::Value>(&game::user_dir()?.join("beamlore").join("profile.json"));
    read().ok().and_then(|p| p.get("mods")?.as_u64()).unwrap_or(0)
}

/// Old commands must not run again in a new game session.
pub fn clear_commands() {
    if let Ok(dir) = game::user_dir() {
        let _ = std::fs::remove_file(dir.join("beamlore").join("commands.json"));
    }
}

fn version_in(info: &[u8]) -> Option<String> {
    serde_json::from_slice::<serde_json::Value>(info).ok()?.get("version")?.as_str().map(String::from)
}

fn zip_version(path: &Path) -> Option<String> {
    let mut text = Vec::new();
    crate::archive::open(path).ok()?.by_name("info.json").ok()?.read_to_end(&mut text).ok()?;
    version_in(&text)
}

pub fn installed_version() -> Option<String> {
    zip_version(&game::user_dir().ok()?.join("mods").join(ZIP_NAME))
}

fn write_zip(path: &Path) -> Res<()> {
    let mut zip = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for (name, text) in FILES {
        zip.start_file(*name, zip::write::SimpleFileOptions::default()).map_err(err)?;
        zip.write_all(text).map_err(err)?;
    }
    write_atomic(path, &zip.finish().map_err(err)?.into_inner())
}

/// Installs or updates the mod and makes sure the game has it switched on.
pub fn install() -> Res<()> {
    let mods = game::mods_dir()?;
    let path = mods.join(ZIP_NAME);
    if zip_version(&path) != version_in(FILES[0].1) {
        write_zip(&path)?;
    }
    switch_on(&mods);
    Ok(())
}

/// Joining a server makes BeamMP switch off every mod the server does not have,
/// and the game remembers that. What Beamlore handed over has to load again.
pub fn switch_on(mods: &Path) {
    edit_game_db(mods, |list| {
        let mut changed = false;
        for (name, entry) in list.iter_mut() {
            let ours = name == "beamlore_companion" || entry["dirname"].as_str().is_some_and(|d| d.trim_matches('/').eq_ignore_ascii_case("mods/beamlore"));
            if ours && entry["active"] == false {
                entry["active"] = true.into();
                changed = true;
            }
        }
        changed
    });
}

fn edit_game_db(mods: &Path, edit: impl FnOnce(&mut serde_json::Map<String, serde_json::Value>) -> bool) {
    let path = mods.join("db.json");
    let Ok(mut json) = read_json::<serde_json::Value>(&path) else { return };
    if json.get_mut("mods").and_then(|m| m.as_object_mut()).is_some_and(edit) {
        let _ = write_json(&path, &json);
    }
}

#[tauri::command(async)]
pub fn set_companion(on: bool) -> Res<()> {
    if on {
        install()?;
    } else if let Ok(mods) = game::mods_dir() {
        match std::fs::remove_file(mods.join(ZIP_NAME)) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => {
                return Err("Close BeamNG first, it is using the mod".into());
            }
            _ => edit_game_db(&mods, |list| list.remove("beamlore_companion").is_some()),
        }
    }
    game::change_settings(|s| s.companion = on)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_reports_with_and_without_multiplayer() {
        let s: GameStatus = serde_json::from_str(r#"{"connected":true,"timestamp":1,"gameState":"playing","level":{"isLoaded":true,"name":"Derby","id":"x"}}"#).unwrap();
        assert_eq!(s.level.unwrap().name.as_deref(), Some("Derby"));
        assert!(s.multiplayer.is_none());
        let s: GameStatus = serde_json::from_str(r#"{"connected":true,"timestamp":1,"multiplayer":{"isOnline":true,"serverName":"CaRP","players":14,"maxPlayers":20,"ping":32}}"#).unwrap();
        assert_eq!(s.multiplayer.unwrap().players, Some(14));
    }

    #[test]
    fn switches_on_what_beammp_switched_off() {
        let mods = std::env::temp_dir().join(format!("beamlore-db-{}", new_id()));
        std::fs::create_dir_all(&mods).unwrap();
        let db = mods.join("db.json");
        let text = r#"{"header":{"version":1.1},"mods":{"beamlore_companion":{"active":false,"dirname":"/mods/"},"beamlorecar":{"active":false,"dirname":"/mods/beamlore/"},
            "own":{"active":false,"dirname":"/mods/repo/"},"odd":7}}"#;
        std::fs::write(&db, text).unwrap();
        switch_on(&mods);
        let after: serde_json::Value = read_json(&db).unwrap();
        assert_eq!(after["mods"]["beamlore_companion"]["active"], true);
        assert_eq!(after["mods"]["beamlorecar"]["active"], true);
        assert_eq!(after["mods"]["own"]["active"], false);
        assert_eq!((&after["mods"]["odd"], &after["header"]["version"]), (&7.into(), &1.1.into()));
        std::fs::remove_dir_all(mods).unwrap();
    }

    #[test]
    fn bundled_mod_is_complete() {
        let path = std::env::temp_dir().join(format!("beamlore-{}.zip", new_id()));
        write_zip(&path).unwrap();
        assert!(zip_version(&path).is_some());
        assert_eq!(zip_version(&path), version_in(FILES[0].1));
        std::fs::remove_file(path).unwrap();
    }
}
