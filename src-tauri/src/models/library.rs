use serde::{Deserialize, Serialize};
use super::ModType;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ModSource {
    Local,
    Registry,
}

impl Default for ModSource {
    fn default() -> Self {
        ModSource::Local
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryMod {
    pub id: String,
    pub name: String,
    pub file_name: String,
    pub size: u64,
    pub mod_type: ModType,
    pub date_added: i64,
    pub date_modified: i64,
    #[serde(default)]
    pub source: ModSource,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub registry_mod_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub registry_slug: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct LibraryData {
    pub mods: Vec<LibraryMod>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileMod {
    pub mod_id: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub icon: Option<String>,
    pub mods: Vec<ProfileMod>,
    pub created_at: i64,
    pub updated_at: i64,
    pub last_played: Option<i64>,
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
    pub profile: Option<Profile>,
    pub library_mods: Vec<LibraryMod>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ExportType {
    Profile,
    FullBackup,
}
