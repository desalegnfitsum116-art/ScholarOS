mod commands;
mod db;
mod error;
mod models;
mod services;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let state = db::init(&app.handle()).map_err(|e| {
                eprintln!("Database initialization failed: {}", e.message);
                std::io::Error::new(std::io::ErrorKind::Other, e.message)
            })?;
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::subjects::list_subjects,
            commands::subjects::get_subject,
            commands::subjects::create_subject,
            commands::subjects::update_subject,
            commands::subjects::delete_subject,
            commands::settings::get_setting,
            commands::settings::set_setting,
            commands::settings::list_settings,
            commands::system::get_db_info,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
