use rusqlite::params;
use tauri::State;
use uuid::Uuid;
use crate::{commands::attachments::cleanup_entity_attachments_bulk, db::connection::DbState, error::AppError, models::subject::{CreateSubjectInput, Subject, UpdateSubjectInput}};

fn map_subject(row: &rusqlite::Row<'_>) -> rusqlite::Result<Subject> {
    Ok(Subject {
        id: row.get("id")?,
        name: row.get("name")?,
        icon: row.get("icon")?,
        color: row.get("color")?,
        description: row.get("description")?,
        teacher: row.get("teacher")?,
        academic_level: row.get("academic_level")?,
        start_date: row.get("start_date")?,
        status: row.get("status")?,
        custom_tags: row.get("custom_tags")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

#[tauri::command]
pub fn list_subjects(state: State<'_, DbState>, include_archived: Option<bool>) -> Result<Vec<Subject>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    let include_archived = include_archived.unwrap_or(false);
    let sql = if include_archived {
        "SELECT * FROM subjects ORDER BY created_at ASC"
    } else {
        "SELECT * FROM subjects WHERE status = 'active' ORDER BY created_at ASC"
    };
    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map([], map_subject)?;
    let mut out = Vec::new();
    for row in rows { out.push(row?); }
    Ok(out)
}

#[tauri::command]
pub fn get_subject(state: State<'_, DbState>, id: String) -> Result<Option<Subject>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    let mut stmt = conn.prepare("SELECT * FROM subjects WHERE id = ?1")?;
    let mut rows = stmt.query(params![id])?;
    if let Some(row) = rows.next()? {
        return Ok(Some(map_subject(row)?));
    }
    Ok(None)
}

#[tauri::command]
pub fn create_subject(state: State<'_, DbState>, input: CreateSubjectInput) -> Result<Subject, AppError> {
    let name = input.name.trim();
    if name.is_empty() { return Err(AppError::new("Subject name is required")); }
    let now = chrono::Utc::now().to_rfc3339();
    let subject = Subject {
        id: Uuid::new_v4().to_string(),
        name: name.to_string(),
        icon: input.icon.unwrap_or_else(|| "BookOpen".to_string()),
        color: input.color.unwrap_or_else(|| "#4F46E5".to_string()),
        description: input.description.filter(|s| !s.trim().is_empty()),
        teacher: input.teacher.filter(|s| !s.trim().is_empty()),
        academic_level: input.academic_level.filter(|s| !s.trim().is_empty()),
        start_date: input.start_date.filter(|s| !s.trim().is_empty()),
        status: "active".to_string(),
        custom_tags: input.custom_tags.filter(|s| !s.trim().is_empty()),
        created_at: now.clone(),
        updated_at: now,
    };
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    conn.execute(
        "INSERT INTO subjects (id,name,icon,color,description,teacher,academic_level,start_date,status,custom_tags,created_at,updated_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12)",
        params![subject.id, subject.name, subject.icon, subject.color, subject.description, subject.teacher, subject.academic_level, subject.start_date, subject.status, subject.custom_tags, subject.created_at, subject.updated_at],
    )?;
    conn.execute(
        "INSERT INTO activity_logs (id, subject_id, entity_type, entity_id, action, title, details, created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
        params![Uuid::new_v4().to_string(), subject.id, "subject", subject.id, "created", format!("Created subject: {}", subject.name), Option::<String>::None, subject.created_at],
    )?;
    Ok(subject)
}

#[tauri::command]
pub fn update_subject(state: State<'_, DbState>, input: UpdateSubjectInput) -> Result<Subject, AppError> {
    let name = input.name.trim();
    if name.is_empty() { return Err(AppError::new("Subject name is required")); }
    let now = chrono::Utc::now().to_rfc3339();
    let status = input.status.unwrap_or_else(|| "active".to_string());
    if status != "active" && status != "archived" { return Err(AppError::new("Invalid subject status")); }
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    let existing: Option<String> = conn.query_row("SELECT id FROM subjects WHERE id = ?1", params![input.id], |r| r.get(0)).ok();
    if existing.is_none() { return Err(AppError::new("Subject not found")); }
    conn.execute(
        "UPDATE subjects SET name=?1, icon=?2, color=?3, description=?4, teacher=?5, academic_level=?6, start_date=?7, status=?8, custom_tags=?9, updated_at=?10 WHERE id=?11",
        params![name, input.icon.unwrap_or_else(|| "BookOpen".to_string()), input.color.unwrap_or_else(|| "#4F46E5".to_string()), input.description.filter(|s| !s.trim().is_empty()), input.teacher.filter(|s| !s.trim().is_empty()), input.academic_level.filter(|s| !s.trim().is_empty()), input.start_date.filter(|s| !s.trim().is_empty()), status, input.custom_tags.filter(|s| !s.trim().is_empty()), now, input.id],
    )?;
    drop(conn);
    get_subject(state, input.id)?.ok_or_else(|| AppError::new("Subject not found after update"))
}

fn collect_ids(conn: &rusqlite::Connection, sql: &str, id: &str) -> Result<Vec<String>, AppError> {
    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map(params![id], |r| r.get(0))?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn delete_subject(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    // Collect child entity IDs for attachment cleanup before cascade delete
    let note_ids = collect_ids(&conn, "SELECT id FROM notes WHERE subject_id=?1", &id)?;
    let assignment_ids = collect_ids(&conn, "SELECT id FROM assignments WHERE subject_id=?1", &id)?;
    let resource_ids = collect_ids(&conn, "SELECT id FROM resources WHERE subject_id=?1", &id)?;
    let feedback_ids = collect_ids(&conn, "SELECT id FROM teacher_feedback WHERE subject_id=?1", &id)?;
    let certificate_ids = collect_ids(&conn, "SELECT id FROM certificates WHERE subject_id=?1", &id)?;
    let test_ids = collect_ids(&conn, "SELECT id FROM test_results WHERE subject_id=?1", &id)?;
    let goal_ids = collect_ids(&conn, "SELECT id FROM academic_goals WHERE subject_id=?1", &id)?;
    let revision_ids = collect_ids(&conn, "SELECT id FROM revision_topics WHERE subject_id=?1", &id)?;
    let timetable_ids = collect_ids(&conn, "SELECT id FROM timetable_entries WHERE subject_id=?1", &id)?;
    let event_ids = collect_ids(&conn, "SELECT id FROM calendar_events WHERE subject_id=?1", &id)?;

    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "note", &note_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "assignment", &assignment_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "resource", &resource_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "teacher_feedback", &feedback_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "certificate", &certificate_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "test_result", &test_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "academic_goal", &goal_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "revision_topic", &revision_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "timetable_entry", &timetable_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "calendar_event", &event_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "subject", &[id.clone()])?;

    let affected = conn.execute("DELETE FROM subjects WHERE id = ?1", params![id])?;
    if affected == 0 { return Err(AppError::new("Subject not found")); }
    Ok(())
}
