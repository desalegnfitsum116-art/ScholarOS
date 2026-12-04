use rusqlite::params;
use tauri::State;
use uuid::Uuid;
use crate::{db::connection::DbState, error::AppError, models::revision_topic::{RevisionTopic, RevisionTopicInput}};

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<RevisionTopic> {
    Ok(RevisionTopic { id:r.get("id")?, subject_id:r.get("subject_id")?, title:r.get("title")?, description:r.get("description")?, completed:r.get::<_, i64>("completed")? != 0, created_at:r.get("created_at")?, updated_at:r.get("updated_at")? })
}

#[tauri::command]
pub fn list_revision_topics(state: State<'_, DbState>, subject_id: String) -> Result<Vec<RevisionTopic>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT * FROM revision_topics WHERE subject_id=?1 ORDER BY completed ASC, created_at DESC")?;
    let rows = stmt.query_map(params![subject_id], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_revision_topic(state: State<'_, DbState>, input: RevisionTopicInput) -> Result<RevisionTopic, AppError> {
    let title = input.title.trim();
    if title.is_empty() { return Err(AppError::new("Topic title is required")); }
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
    let exists: Option<String> = conn.query_row("SELECT id FROM revision_topics WHERE id=?1", params![id], |r| r.get(0)).ok();
    let completed = if input.completed.unwrap_or(false) { 1 } else { 0 };
    if exists.is_some() {
        conn.execute("UPDATE revision_topics SET title=?1,description=?2,completed=?3,updated_at=?4 WHERE id=?5", params![title,input.description,completed,now,id])?;
    } else {
        conn.execute("INSERT INTO revision_topics (id,subject_id,title,description,completed,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7)",
            params![id,input.subject_id,title,input.description,completed,now,now])?;
    }
    let mut stmt = conn.prepare("SELECT * FROM revision_topics WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map)?)
}

#[tauri::command]
pub fn delete_revision_topic(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    conn.execute("DELETE FROM revision_topics WHERE id=?1", params![id])?;
    Ok(())
}
