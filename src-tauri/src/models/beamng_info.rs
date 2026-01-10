use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeamNGInfo {
    pub detected: bool,
    pub base_path: Option<String>,
    pub versions: Vec<String>,
    pub active_version: Option<String>,
    pub mods_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub beamng_path: Option<String>,
    pub active_version: Option<String>,
}
