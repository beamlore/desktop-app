mod archive;
mod commands;
mod core;
mod models;

use commands::{beammp, bridge, discord, game, library, logs, profiles};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|_| {
            discord::start();
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            game::get_setup,
            game::set_game_exe,
            game::set_user_folder,
            game::open_place,
            game::poll_game,
            game::launch,
            library::get_library,
            library::import_mods,
            library::rename_mod,
            library::delete_mods,
            library::reveal_mod,
            library::find_mods,
            profiles::get_profiles,
            profiles::create_profile,
            profiles::rename_profile,
            profiles::delete_profile,
            profiles::set_active_profile,
            profiles::set_profile_mods,
            profiles::find_conflicts,
            profiles::export_profile,
            profiles::import_profile,
            beammp::set_beammp_path,
            beammp::get_servers,
            beammp::install_beammp,
            beammp::join_running,
            bridge::set_companion,
            discord::set_discord,
            game::set_vr,
            logs::get_app_log,
            logs::clear_app_log,
            logs::get_game_log,
            logs::reveal_game_log,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Beamlore");
}
