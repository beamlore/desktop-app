use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ModType {
    Vehicle,
    Map,
    Ui,
    Sound,
    Mixed,
    #[default]
    #[serde(other)]
    Unknown,
}

/// One mod archive in the library. Fields that older versions wrote and that
/// are no longer used (registry ids) are ignored when reading.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct LibraryMod {
    pub id: String,
    pub name: String,
    pub file_name: String,
    pub size: u64,
    pub mod_type: ModType,
    pub date_added: i64,
    pub author: Option<String>,
    pub version: Option<String>,
    /// File name in the thumbnail folder
    pub thumb: Option<String>,
    /// Which generation of the archive reader filled the fields above
    pub scan: u32,
    /// Set on every read, true when the archive is gone from disk
    pub missing: bool,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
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

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub mods: Vec<ProfileMod>,
    pub created_at: i64,
    pub updated_at: i64,
    pub last_played: Option<i64>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ProfilesData {
    pub profiles: Vec<Profile>,
    pub active_profile_id: Option<String>,
}

/// manifest.json inside a .beamlore file
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileExport {
    pub version: String,
    #[serde(default)]
    pub export_type: String,
    pub profile: Option<Profile>,
    pub library_mods: Vec<LibraryMod>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    /// Chosen by hand when the game is not found
    pub game_exe: Option<String>,
    pub user_folder: Option<String>,
    pub companion: bool,
    pub discord: bool,
    pub vr: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self { game_exe: None, user_folder: None, companion: true, discord: true, vr: false }
    }
}
