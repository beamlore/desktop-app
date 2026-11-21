use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write as IoWrite;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::Manager;

fn get_bridge_path() -> Option<PathBuf> {
    get_beamng_base_path().map(|p| p.join("current").join("beamlore"))
}

fn get_beamng_base_path() -> Option<PathBuf> {
    dirs::data_local_dir().map(|p| p.join("BeamNG").join("BeamNG.drive"))
}

fn get_beamng_mods_path() -> Option<PathBuf> {
    get_beamng_base_path().map(|p| p.join("current").join("mods"))
}

fn ensure_bridge_folder() -> Result<PathBuf, String> {
    let path = get_bridge_path().ok_or("Could not determine bridge path")?;
    if !path.exists() {
        fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    }
    Ok(path)
}

fn now_millis() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}

fn generate_command_id() -> String {
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};

    let mut hasher = DefaultHasher::new();
    now_millis().hash(&mut hasher);
    std::process::id().hash(&mut hasher);
    let random: u64 = rand::random();
    random.hash(&mut hasher);
    format!("cmd_{:x}", hasher.finish())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LevelInfo {
    pub name: Option<String>,
    pub id: Option<String>,
    pub is_loaded: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VehicleInfo {
    pub name: Option<String>,
    pub id: Option<String>,
    pub part_config: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameStatus {
    pub connected: bool,
    pub timestamp: i64,
    pub game_state: Option<String>,
    pub level: Option<LevelInfo>,
    pub vehicle: Option<VehicleInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToastCommand {
    pub title: String,
    pub message: String,
    pub icon: Option<String>,
    pub duration: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeamMPConnectCommand {
    pub ip: String,
    pub port: u16,
    pub name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Command {
    id: String,
    #[serde(rename = "type")]
    cmd_type: String,
    payload: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CommandsFile {
    timestamp: i64,
    commands: Vec<Command>,
    last_processed: Option<String>,
}

const STALE_THRESHOLD_MS: i64 = 5000;
const MAX_COMMANDS: usize = 10;

impl CommandsFile {
    fn empty() -> Self {
        Self {
            timestamp: now_millis(),
            commands: Vec::new(),
            last_processed: None,
        }
    }

    fn load(path: &PathBuf) -> Self {
        if !path.exists() {
            return Self::empty();
        }
        fs::read_to_string(path)
            .ok()
            .and_then(|content| serde_json::from_str(&content).ok())
            .unwrap_or_else(Self::empty)
    }

    fn save(&mut self, path: &PathBuf) -> Result<(), String> {
        self.timestamp = now_millis();
        if self.commands.len() > MAX_COMMANDS {
            self.commands = self.commands.split_off(self.commands.len() - MAX_COMMANDS);
        }
        let json = serde_json::to_string_pretty(self).map_err(|e| e.to_string())?;
        fs::write(path, json).map_err(|e| e.to_string())
    }
}

#[tauri::command]
pub async fn get_game_bridge_status() -> Result<Option<GameStatus>, String> {
    let bridge_path = get_bridge_path().ok_or("Could not determine bridge path")?;
    let status_path = bridge_path.join("status.json");

    if !status_path.exists() {
        return Ok(None);
    }

    let content = fs::read_to_string(&status_path).map_err(|e| e.to_string())?;
    let status: GameStatus = serde_json::from_str(&content).map_err(|e| e.to_string())?;

    let age = now_millis() - status.timestamp;
    if age > STALE_THRESHOLD_MS {
        return Ok(Some(GameStatus {
            connected: false,
            timestamp: status.timestamp,
            game_state: None,
            level: None,
            vehicle: None,
        }));
    }

    Ok(Some(status))
}

#[tauri::command]
pub async fn send_beammp_connect(server: BeamMPConnectCommand) -> Result<(), String> {
    let commands_path = ensure_bridge_folder()?.join("commands.json");
    let mut commands_file = CommandsFile::load(&commands_path);

    commands_file.commands.retain(|cmd| cmd.cmd_type != "beammp_connect");
    commands_file.commands.push(Command {
        id: generate_command_id(),
        cmd_type: "beammp_connect".to_string(),
        payload: serde_json::to_value(server).map_err(|e| e.to_string())?,
    });

    commands_file.save(&commands_path)
}

#[tauri::command]
pub async fn send_game_toast(toast: ToastCommand) -> Result<(), String> {
    let commands_path = ensure_bridge_folder()?.join("commands.json");
    let mut commands_file = CommandsFile::load(&commands_path);

    commands_file.commands.push(Command {
        id: generate_command_id(),
        cmd_type: "toast".to_string(),
        payload: serde_json::to_value(toast).map_err(|e| e.to_string())?,
    });

    commands_file.save(&commands_path)
}

#[tauri::command]
pub async fn is_bridge_connected() -> Result<bool, String> {
    if let Some(status) = get_game_bridge_status().await? {
        return Ok(status.connected);
    }
    Ok(false)
}

#[tauri::command]
pub async fn clear_bridge_commands() -> Result<(), String> {
    let bridge_path = get_bridge_path().ok_or("Could not determine bridge path")?;
    let commands_path = bridge_path.join("commands.json");

    if commands_path.exists() {
        fs::remove_file(&commands_path).map_err(|e| e.to_string())?;
    }

    Ok(())
}

fn get_companion_mod_path() -> Option<PathBuf> {
    get_beamng_mods_path().map(|p| p.join("beamlore_companion.zip"))
}

#[tauri::command]
pub async fn is_companion_mod_installed() -> Result<bool, String> {
    let path = get_companion_mod_path().ok_or("Could not determine mod path")?;
    Ok(path.exists())
}

#[tauri::command]
pub async fn get_companion_mod_version() -> Result<Option<String>, String> {
    let path = get_companion_mod_path().ok_or("Could not determine mod path")?;

    if !path.exists() {
        return Ok(None);
    }

    let file = fs::File::open(&path).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;

    if let Ok(mut info_file) = archive.by_name("info.json") {
        use std::io::Read;
        let mut content = String::new();
        info_file
            .read_to_string(&mut content)
            .map_err(|e| e.to_string())?;

        if let Ok(info) = serde_json::from_str::<serde_json::Value>(&content) {
            if let Some(version) = info.get("version").and_then(|v| v.as_str()) {
                return Ok(Some(version.to_string()));
            }
        }
    }

    Ok(None)
}

#[tauri::command]
pub async fn get_bundled_companion_mod_version() -> Result<String, String> {
    let info: serde_json::Value =
        serde_json::from_str(MOD_INFO_JSON).map_err(|e| e.to_string())?;
    info.get("version")
        .and_then(|v| v.as_str())
        .map(|v| v.to_string())
        .ok_or_else(|| "Companion mod version not found".to_string())
}

pub fn clear_beammp_connect_commands() -> Result<(), String> {
    let commands_path = get_bridge_path()
        .ok_or("Could not determine bridge path")?
        .join("commands.json");

    if !commands_path.exists() {
        return Ok(());
    }

    let mut commands_file = CommandsFile::load(&commands_path);
    commands_file.commands.retain(|cmd| cmd.cmd_type != "beammp_connect");
    commands_file.save(&commands_path)
}

pub fn install_companion_mod_internal(app: &tauri::AppHandle) -> Result<(), String> {
    let mods_path = get_beamng_mods_path().ok_or("BeamNG mods folder not found")?;

    if !mods_path.exists() {
        fs::create_dir_all(&mods_path).map_err(|e| e.to_string())?;
    }

    let dest_path = mods_path.join("beamlore_companion.zip");

    let resource_path = app
        .path()
        .resource_dir()
        .map_err(|e| e.to_string())?
        .join("resources")
        .join("beamlore_companion.zip");

    if resource_path.exists() {
        fs::copy(&resource_path, &dest_path).map_err(|e| e.to_string())?;
    } else {
        create_companion_mod_zip(&dest_path)?;
    }

    Ok(())
}

#[tauri::command]
pub async fn install_companion_mod(app: tauri::AppHandle) -> Result<(), String> {
    install_companion_mod_internal(&app)
}

#[tauri::command]
pub async fn uninstall_companion_mod() -> Result<(), String> {
    let path = get_companion_mod_path().ok_or("Could not determine mod path")?;

    if path.exists() {
        fs::remove_file(&path).map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub async fn debug_bridge_paths() -> Result<serde_json::Value, String> {
    let beamng_base = get_beamng_base_path();
    let mods_path = get_beamng_mods_path();
    let companion_path = get_companion_mod_path();
    let bridge_path = get_bridge_path();

    Ok(serde_json::json!({
        "beamngBase": beamng_base.as_ref().map(|p| p.to_string_lossy().to_string()),
        "beamngBaseExists": beamng_base.as_ref().map(|p| p.exists()).unwrap_or(false),
        "modsPath": mods_path.as_ref().map(|p| p.to_string_lossy().to_string()),
        "modsPathExists": mods_path.as_ref().map(|p| p.exists()).unwrap_or(false),
        "companionPath": companion_path.as_ref().map(|p| p.to_string_lossy().to_string()),
        "companionExists": companion_path.as_ref().map(|p| p.exists()).unwrap_or(false),
        "bridgePath": bridge_path.as_ref().map(|p| p.to_string_lossy().to_string()),
        "bridgeExists": bridge_path.as_ref().map(|p| p.exists()).unwrap_or(false),
    }))
}

fn create_companion_mod_zip(dest_path: &PathBuf) -> Result<(), String> {
    use zip::write::SimpleFileOptions;

    let file = fs::File::create(dest_path).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    zip.start_file("info.json", options)
        .map_err(|e| e.to_string())?;
    zip.write_all(MOD_INFO_JSON.as_bytes())
        .map_err(|e| e.to_string())?;

    zip.start_file("scripts/beamlore_companion/modScript.lua", options)
        .map_err(|e| e.to_string())?;
    zip.write_all(MOD_SCRIPT_LUA.as_bytes())
        .map_err(|e| e.to_string())?;

    zip.start_file("lua/ge/extensions/beamlore/bridge.lua", options)
        .map_err(|e| e.to_string())?;
    zip.write_all(MOD_BRIDGE_LUA.as_bytes())
        .map_err(|e| e.to_string())?;

    zip.start_file("ui/modules/apps/BeamloreToast/app.html", options)
        .map_err(|e| e.to_string())?;
    zip.write_all(MOD_TOAST_HTML.as_bytes())
        .map_err(|e| e.to_string())?;

    zip.start_file("ui/modules/apps/BeamloreToast/app.js", options)
        .map_err(|e| e.to_string())?;
    zip.write_all(MOD_TOAST_JS.as_bytes())
        .map_err(|e| e.to_string())?;

    zip.start_file("ui/modules/apps/BeamloreToast/app.css", options)
        .map_err(|e| e.to_string())?;
    zip.write_all(MOD_TOAST_CSS.as_bytes())
        .map_err(|e| e.to_string())?;

    zip.start_file("ui/modules/apps/BeamloreToast/app.json", options)
        .map_err(|e| e.to_string())?;
    zip.write_all(MOD_TOAST_JSON.as_bytes())
        .map_err(|e| e.to_string())?;

    zip.finish().map_err(|e| e.to_string())?;
    Ok(())
}

const MOD_INFO_JSON: &str = include_str!("../../src-mod/info.json");
const MOD_SCRIPT_LUA: &str = include_str!("../../src-mod/modScript.lua");
const MOD_BRIDGE_LUA: &str = include_str!("../../src-mod/lua/ge/extensions/beamlore/bridge.lua");
const MOD_TOAST_HTML: &str = include_str!("../../src-mod/ui/modules/apps/BeamloreToast/app.html");
const MOD_TOAST_JS: &str = include_str!("../../src-mod/ui/modules/apps/BeamloreToast/app.js");
const MOD_TOAST_CSS: &str = include_str!("../../src-mod/ui/modules/apps/BeamloreToast/app.css");
const MOD_TOAST_JSON: &str = include_str!("../../src-mod/ui/modules/apps/BeamloreToast/app.json");
