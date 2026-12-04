use rusqlite::params;
use tauri::State;
use uuid::Uuid;
use crate::{db::connection::DbState, error::AppError, models::note::{Note, NoteInput}};

fn map(row: &rusqlite::Row<'_>) -> rusqlite::Result<Note> {
    Ok(Note {
        id: row.get("id")?, subject_id: row.get("subject_id")?, folder_id: row.get("folder_id")?,
        title: row.get("title")?, content: row.get("content")?, is_pinned: row.get::<_, i64>("is_pinned")? != 0,
        created_at: row.get("created_at")?, updated_at: row.get("updated_at")?,
    })
}

#[tauri::command]
pub fn list_notes(state: State<'_, DbState>, subject_id: String) -> Result<Vec<Note>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT * FROM notes WHERE subject_id=?1 ORDER BY is_pinned DESC, updated_at DESC")?;
    let rows = stmt.query_map(params![subject_id], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_note(state: State<'_, DbState>, input: NoteInput) -> Result<Note, AppError> {
    let title = input.title.trim();
    if title.is_empty() { return Err(AppError::new("Note title is required")); }
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
    let exists: Option<String> = conn.query_row("SELECT id FROM notes WHERE id=?1", params![id], |r| r.get(0)).ok();
    let content = input.content.unwrap_or_default();
    let pinned = if input.is_pinned.unwrap_or(false) { 1 } else { 0 };
    if exists.is_some() {
        conn.execute("UPDATE notes SET title=?1, content=?2, folder_id=?3, is_pinned=?4, updated_at=?5 WHERE id=?6",
            params![title, content, input.folder_id, pinned, now, id])?;
    } else {
        conn.execute("INSERT INTO notes (id,subject_id,folder_id,title,content,is_pinned,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
            params![id, input.subject_id, input.folder_id, title, content, pinned, now, now])?;
        conn.execute("INSERT INTO activity_logs (id,subject_id,entity_type,entity_id,action,title,details,created_at) VALUES (?1,?2,'note',?3,'created',?4,NULL,?5)",
            params![Uuid::new_v4().to_string(), input.subject_id, id, format!("Created note: {}", title), now])?;
    }
    let mut stmt = conn.prepare("SELECT * FROM notes WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map)?)
}

#[tauri::command]
pub fn delete_note(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    conn.execute("DELETE FROM notes WHERE id=?1", params![id])?;
    Ok(())
}
