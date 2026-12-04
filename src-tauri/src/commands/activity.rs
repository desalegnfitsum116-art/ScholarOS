use rusqlite::params;
use tauri::State;
use crate::{db::connection::DbState, error::AppError, models::activity::ActivityLog};

#[tauri::command]
pub fn list_subject_activity(state: State<'_, DbState>, subject_id: String, limit: Option<i64>) -> Result<Vec<ActivityLog>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let lim = limit.unwrap_or(50);
    let mut stmt = conn.prepare("SELECT id,subject_id,entity_type,entity_id,action,title,details,created_at FROM activity_logs WHERE subject_id=?1 ORDER BY created_at DESC LIMIT ?2")?;
    let rows = stmt.query_map(params![subject_id, lim], |r| Ok(ActivityLog {
        id:r.get("id")?, subject_id:r.get("subject_id")?, entity_type:r.get("entity_type")?, entity_id:r.get("entity_id")?, action:r.get("action")?, title:r.get("title")?, details:r.get("details")?, created_at:r.get("created_at")?,
    }))?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn list_recent_activity(state: State<'_, DbState>, limit: Option<i64>) -> Result<Vec<ActivityLog>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let lim = limit.unwrap_or(30);
    let mut stmt = conn.prepare("SELECT id,subject_id,entity_type,entity_id,action,title,details,created_at FROM activity_logs ORDER BY created_at DESC LIMIT ?1")?;
    let rows = stmt.query_map(params![lim], |r| Ok(ActivityLog {
        id:r.get("id")?, subject_id:r.get("subject_id")?, entity_type:r.get("entity_type")?, entity_id:r.get("entity_id")?, action:r.get("action")?, title:r.get("title")?, details:r.get("details")?, created_at:r.get("created_at")?,
    }))?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}
