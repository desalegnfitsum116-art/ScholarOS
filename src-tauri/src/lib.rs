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
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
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
            commands::subjects::list_subject_groups,
            commands::subjects::create_subject_group,
            commands::subjects::update_subject_group,
            commands::subjects::delete_subject_group,
            commands::subjects::reorder_subject_groups,
            commands::subjects::set_subject_favorite,
            commands::subjects::move_subject_to_group,
            commands::subjects::reorder_subjects,
            commands::subjects::touch_subject,
            commands::settings::get_setting,
            commands::settings::set_setting,
            commands::settings::list_settings,
            commands::system::get_db_info,
            commands::notes::list_notes,
            commands::notes::list_all_notes,
            commands::notes::save_note,
            commands::notes::delete_note,
            commands::notes::list_note_folders,
            commands::notes::save_note_folder,
            commands::notes::delete_note_folder,
            commands::assignments::list_assignments,
            commands::assignments::list_all_assignments,
            commands::assignments::save_assignment,
            commands::assignments::delete_assignment,
            commands::test_results::list_test_results,
            commands::test_results::list_all_test_results,
            commands::test_results::save_test_result,
            commands::test_results::delete_test_result,
            commands::resources::list_resources,
            commands::resources::list_all_resources,
            commands::resources::save_resource,
            commands::resources::delete_resource,
            commands::teacher_feedback::list_teacher_feedback,
            commands::teacher_feedback::list_all_teacher_feedback,
            commands::teacher_feedback::save_teacher_feedback,
            commands::teacher_feedback::delete_teacher_feedback,
            commands::certificates::list_certificates,
            commands::certificates::list_all_certificates,
            commands::certificates::save_certificate,
            commands::certificates::delete_certificate,
            commands::revision_topics::list_revision_topics,
            commands::revision_topics::list_all_revision_topics,
            commands::revision_topics::save_revision_topic,
            commands::revision_topics::delete_revision_topic,
            commands::academic_goals::list_academic_goals,
            commands::academic_goals::list_all_academic_goals,
            commands::academic_goals::save_academic_goal,
            commands::academic_goals::delete_academic_goal,
            commands::activity::list_subject_activity,
            commands::activity::list_recent_activity,
            commands::timetable::list_timetable_entries,
            commands::timetable::save_timetable_entry,
            commands::timetable::delete_timetable_entry,
            commands::workspace::get_workspace_layout,
            commands::workspace::save_workspace_layout,
            commands::workspace::reset_workspace_layout,
            commands::dashboard::get_dashboard_layout,
            commands::dashboard::save_dashboard_layout,
            commands::dashboard::reset_dashboard_layout,
            commands::calendar::list_calendar_events,
            commands::calendar::save_calendar_event,
            commands::calendar::delete_calendar_event,
            commands::attachments::import_attachment,
            commands::attachments::list_attachments,
            commands::attachments::read_attachment_data,
            commands::attachments::delete_attachment,
            commands::data_management::check_integrity,
            commands::data_management::create_backup,
            commands::data_management::restore_backup,
            commands::data_management::export_data,
            commands::data_management::import_data,
            commands::data_management::pick_directory,
            commands::data_management::pick_export_file,
            commands::data_management::pick_import_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
