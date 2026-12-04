use serde::Serialize;
use tauri::State;
use crate::{db::connection::DbState, error::AppError};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DbInfo {
    pub db_path: String,
    pub attachments_dir: String,
    pub db_size_bytes: u64,
    pub subject_count: i64,
    pub note_count: i64,
    pub assignment_count: i64,
    pub attachment_count: i64,
}

#[tauri::command]
pub fn get_db_info(state: State<'_, DbState>) -> Result<DbInfo, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    let db_size_bytes = std::fs::metadata(&state.db_path).map(|m| m.len()).unwrap_or(0);
    let subject_count: i64 = conn.query_row("SELECT COUNT(*) FROM subjects", [], |r| r.get(0))?;
    let note_count: i64 = conn.query_row("SELECT COUNT(*) FROM notes", [], |r| r.get(0))?;
    let assignment_count: i64 = conn.query_row("SELECT COUNT(*) FROM assignments", [], |r| r.get(0))?;
    let attachment_count: i64 = conn.query_row("SELECT COUNT(*) FROM attachments", [], |r| r.get(0))?;
    Ok(DbInfo {
        db_path: state.db_path.to_string_lossy().to_string(),
        attachments_dir: state.attachments_dir.to_string_lossy().to_string(),
        db_size_bytes,
        subject_count,
        note_count,
        assignment_count,
        attachment_count,
    })
}
