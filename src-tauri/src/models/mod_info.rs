use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModInfo {
    pub id: String,
    pub name: String,
    pub file_name: String,
    pub path: String,
    pub size: u64,
    pub enabled: bool,
    pub date_added: i64,
    pub date_modified: i64,
    pub mod_type: ModType,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModPreview {
    pub name: String,
    pub file_name: String,
    pub size: u64,
    pub contents: Vec<String>,
    pub mod_type: ModType,
    pub has_conflict: bool,
    pub existing_mod: Option<ModInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ModType {
    Vehicle,
    Map,
    Ui,
    Sound,
    Mixed,
    Unknown,
}
