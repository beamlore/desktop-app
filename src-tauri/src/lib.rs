mod commands;
mod models;

use commands::*;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_deep_link::init())
        .invoke_handler(tauri::generate_handler![
            // BeamNG
            detect_beamng,
            get_beamng_versions,
            set_active_version,
            get_mods_path,
            open_mods_folder,
            open_beamng_folder,
            // BeamMP
            detect_beammp,
            is_beammp_installed,
            get_beammp_launcher_path,
            set_beammp_launcher_path,
            fetch_beammp_servers,
            launch_beammp,
            is_beammp_running,
            // Mods (direct BeamNG folder)
            get_mods,
            enable_mod,
            disable_mod,
            delete_mod,
            preview_mod,
            import_mod,
            // Library
            get_library,
            import_to_library,
            delete_from_library,
            get_library_mod_path,
            open_library_folder,
            download_and_import_mod,
            // Profiles
            get_profiles,
            create_profile,
            update_profile,
            delete_profile,
            set_active_profile,
            add_mod_to_profile,
            remove_mod_from_profile,
            toggle_mod_in_profile,
            sync_profile_to_beamng,
            launch_beamng,
            is_beamng_running,
            get_sync_debug_info,
            export_profile,
            import_beamlore_file,
            // Logs
            get_app_logs,
            add_app_log,
            clear_app_logs,
            get_game_log_info,
            get_game_logs,
            open_game_log,
            // Bridge (game communication)
            get_game_bridge_status,
            send_game_toast,
            send_beammp_connect,
            is_bridge_connected,
            clear_bridge_commands,
            is_companion_mod_installed,
            get_companion_mod_version,
            get_bundled_companion_mod_version,
            install_companion_mod,
            uninstall_companion_mod,
            debug_bridge_paths,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
