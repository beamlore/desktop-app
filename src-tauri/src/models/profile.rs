use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub version: String,
    pub mod_states: HashMap<String, bool>, // mod filename -> enabled
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfilesData {
    pub profiles: Vec<Profile>,
    pub active_profile_id: Option<String>,
}

impl Default for ProfilesData {
    fn default() -> Self {
        Self {
            profiles: Vec::new(),
            active_profile_id: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeamloreExport {
    pub version: String,
    pub export_type: ExportType,
    pub profiles: Vec<Profile>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ExportType {
    Profile,
    Backup,
}
