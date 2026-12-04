use rusqlite::params;
use tauri::State;
use uuid::Uuid;
use crate::{db::connection::DbState, error::AppError, models::timetable::{TimetableEntry, TimetableEntryInput}};

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<TimetableEntry> {
    Ok(TimetableEntry { id:r.get("id")?, subject_id:r.get("subject_id")?, class_name:r.get("class_name")?, teacher:r.get("teacher")?, day_of_week:r.get("day_of_week")?, start_time:r.get("start_time")?, end_time:r.get("end_time")?, location:r.get("location")?, notes:r.get("notes")?, created_at:r.get("created_at")?, updated_at:r.get("updated_at")? })
}

fn overlaps(a_start:&str,a_end:&str,b_start:&str,b_end:&str)->bool { a_start < b_end && b_start < a_end }

#[tauri::command]
pub fn list_timetable_entries(state: State<'_, DbState>) -> Result<Vec<TimetableEntry>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT * FROM timetable_entries ORDER BY day_of_week ASC, start_time ASC")?;
    let rows = stmt.query_map([], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_timetable_entry(state: State<'_, DbState>, input: TimetableEntryInput) -> Result<TimetableEntry, AppError> {
    if !(0..=6).contains(&input.day_of_week) { return Err(AppError::new("Invalid day of week")); }
    if input.start_time.trim().is_empty() || input.end_time.trim().is_empty() { return Err(AppError::new("Start and end time are required")); }
    if input.start_time >= input.end_time { return Err(AppError::new("End time must be after start time")); }
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
    // conflict detection
    let mut stmt = conn.prepare("SELECT id,start_time,end_time FROM timetable_entries WHERE day_of_week=?1 AND id != ?2")?;
    let rows = stmt.query_map(params![input.day_of_week, id], |r| Ok((r.get::<_,String>(0)?, r.get::<_,String>(1)?, r.get::<_,String>(2)?)))?;
    for row in rows { let (_,s,e)=row?; if overlaps(&input.start_time,&input.end_time,&s,&e) { return Err(AppError::new("Schedule conflict detected with an existing timetable entry.")); } }
    drop(stmt);
    let exists: Option<String> = conn.query_row("SELECT id FROM timetable_entries WHERE id=?1", params![id], |r| r.get(0)).ok();
    if exists.is_some() {
        conn.execute("UPDATE timetable_entries SET subject_id=?1,class_name=?2,teacher=?3,day_of_week=?4,start_time=?5,end_time=?6,location=?7,notes=?8,updated_at=?9 WHERE id=?10",
            params![input.subject_id,input.class_name,input.teacher,input.day_of_week,input.start_time,input.end_time,input.location,input.notes,now,id])?;
    } else {
        conn.execute("INSERT INTO timetable_entries (id,subject_id,class_name,teacher,day_of_week,start_time,end_time,location,notes,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)",
            params![id,input.subject_id,input.class_name,input.teacher,input.day_of_week,input.start_time,input.end_time,input.location,input.notes,now,now])?;
    }
    let mut stmt = conn.prepare("SELECT * FROM timetable_entries WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map)?)
}

#[tauri::command]
pub fn delete_timetable_entry(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    conn.execute("DELETE FROM timetable_entries WHERE id=?1", params![id])?;
    Ok(())
}
