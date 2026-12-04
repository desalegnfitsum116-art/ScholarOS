use rusqlite::params;
use tauri::State;
use uuid::Uuid;
use crate::{db::connection::DbState, error::AppError, models::assignment::{Assignment, AssignmentInput}};

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<Assignment> {
    Ok(Assignment { id:r.get("id")?, subject_id:r.get("subject_id")?, title:r.get("title")?, description:r.get("description")?, date_assigned:r.get("date_assigned")?, due_date:r.get("due_date")?, status:r.get("status")?, priority:r.get("priority")?, notes:r.get("notes")?, created_at:r.get("created_at")?, updated_at:r.get("updated_at")? })
}

#[tauri::command]
pub fn list_assignments(state: State<'_, DbState>, subject_id: String) -> Result<Vec<Assignment>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT * FROM assignments WHERE subject_id=?1 ORDER BY CASE WHEN due_date IS NULL THEN 1 ELSE 0 END, due_date ASC, created_at DESC")?;
    let rows = stmt.query_map(params![subject_id], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_assignment(state: State<'_, DbState>, input: AssignmentInput) -> Result<Assignment, AppError> {
    let title = input.title.trim();
    if title.is_empty() { return Err(AppError::new("Assignment title is required")); }
    let status = input.status.unwrap_or_else(|| "not_started".to_string());
    let priority = input.priority.unwrap_or_else(|| "medium".to_string());
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
    let exists: Option<String> = conn.query_row("SELECT id FROM assignments WHERE id=?1", params![id], |r| r.get(0)).ok();
    if exists.is_some() {
        conn.execute("UPDATE assignments SET title=?1,description=?2,date_assigned=?3,due_date=?4,status=?5,priority=?6,notes=?7,updated_at=?8 WHERE id=?9",
            params![title,input.description,input.date_assigned,input.due_date,status,priority,input.notes,now,id])?;
    } else {
        conn.execute("INSERT INTO assignments (id,subject_id,title,description,date_assigned,due_date,status,priority,notes,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)",
            params![id,input.subject_id,title,input.description,input.date_assigned,input.due_date,status,priority,input.notes,now,now])?;
        conn.execute("INSERT INTO activity_logs (id,subject_id,entity_type,entity_id,action,title,details,created_at) VALUES (?1,?2,'assignment',?3,'created',?4,NULL,?5)",
            params![Uuid::new_v4().to_string(),input.subject_id,id,format!("Created assignment: {}",title),now])?;
    }
    let mut stmt = conn.prepare("SELECT * FROM assignments WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map)?)
}

#[tauri::command]
pub fn delete_assignment(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    conn.execute("DELETE FROM assignments WHERE id=?1", params![id])?;
    Ok(())
}

#[tauri::command]
pub fn list_all_assignments(state: State<'_, DbState>) -> Result<Vec<Assignment>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT * FROM assignments ORDER BY CASE WHEN due_date IS NULL THEN 1 ELSE 0 END, due_date ASC, created_at DESC")?;
    let rows = stmt.query_map([], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}
