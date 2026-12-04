use rusqlite::params;
use tauri::State;
use uuid::Uuid;
use crate::{db::connection::DbState, error::AppError, models::calendar_event::{CalendarEvent, CalendarEventInput}};

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<CalendarEvent> {
    Ok(CalendarEvent { id:r.get("id")?, subject_id:r.get("subject_id")?, title:r.get("title")?, description:r.get("description")?, event_type:r.get("event_type")?, start_at:r.get("start_at")?, end_at:r.get("end_at")?, all_day:r.get::<_,i64>("all_day")?!=0, source_type:r.get("source_type")?, source_id:r.get("source_id")?, created_at:r.get("created_at")?, updated_at:r.get("updated_at")? })
}

#[tauri::command]
pub fn list_calendar_events(state: State<'_, DbState>) -> Result<Vec<CalendarEvent>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT * FROM calendar_events ORDER BY start_at ASC")?;
    let rows = stmt.query_map([], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_calendar_event(state: State<'_, DbState>, input: CalendarEventInput) -> Result<CalendarEvent, AppError> {
    let title = input.title.trim();
    if title.is_empty() { return Err(AppError::new("Event title is required")); }
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
    let exists: Option<String> = conn.query_row("SELECT id FROM calendar_events WHERE id=?1", params![id], |r| r.get(0)).ok();
    let event_type = input.event_type.unwrap_or_else(|| "event".to_string());
    let all_day = if input.all_day.unwrap_or(false) { 1 } else { 0 };
    if exists.is_some() {
        conn.execute("UPDATE calendar_events SET subject_id=?1,title=?2,description=?3,event_type=?4,start_at=?5,end_at=?6,all_day=?7,source_type=?8,source_id=?9,updated_at=?10 WHERE id=?11",
            params![input.subject_id,title,input.description,event_type,input.start_at,input.end_at,all_day,input.source_type,input.source_id,now,id])?;
    } else {
        conn.execute("INSERT INTO calendar_events (id,subject_id,title,description,event_type,start_at,end_at,all_day,source_type,source_id,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12)",
            params![id,input.subject_id,title,input.description,event_type,input.start_at,input.end_at,all_day,input.source_type,input.source_id,now,now])?;
    }
    let mut stmt = conn.prepare("SELECT * FROM calendar_events WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map)?)
}

#[tauri::command]
pub fn delete_calendar_event(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    conn.execute("DELETE FROM calendar_events WHERE id=?1", params![id])?;
    Ok(())
}
