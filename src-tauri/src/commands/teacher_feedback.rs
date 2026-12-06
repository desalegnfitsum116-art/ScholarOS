use rusqlite::{params, OptionalExtension};
use tauri::State;
use uuid::Uuid;

use crate::{
    db::connection::DbState,
    error::AppError,
    models::teacher_feedback::{TeacherFeedback, TeacherFeedbackInput},
};

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<TeacherFeedback> {
    Ok(TeacherFeedback {
        id: r.get("id")?,
        subject_id: r.get("subject_id")?,
        teacher_name: r.get("teacher_name")?,
        date_received: r.get("date_received")?,
        title: r.get("title")?,
        content: r.get("content")?,
        related_assignment_id: r.get("related_assignment_id")?,
        related_test_id: r.get("related_test_id")?,
        improvement_suggestions: r.get("improvement_suggestions")?,
        personal_response: r.get("personal_response")?,
        reviewed: r.get::<_, i64>("reviewed")? != 0,
        category: r.get("category")?,
        created_at: r.get("created_at")?,
        updated_at: r.get("updated_at")?,
    })
}

#[tauri::command]
pub fn list_teacher_feedback(state: State<'_, DbState>, subject_id: String) -> Result<Vec<TeacherFeedback>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare(
        "SELECT * FROM teacher_feedback WHERE subject_id=?1 ORDER BY reviewed ASC, CASE WHEN date_received IS NULL THEN 1 ELSE 0 END, date_received DESC",
    )?;
    let rows = stmt.query_map(params![subject_id], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn list_all_teacher_feedback(state: State<'_, DbState>) -> Result<Vec<TeacherFeedback>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare(
        "SELECT * FROM teacher_feedback ORDER BY reviewed ASC, CASE WHEN date_received IS NULL THEN 1 ELSE 0 END, date_received DESC",
    )?;
    let rows = stmt.query_map([], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_teacher_feedback(state: State<'_, DbState>, input: TeacherFeedbackInput) -> Result<TeacherFeedback, AppError> {
    let title = input.title.trim();
    if title.is_empty() {
        return Err(AppError::new("Feedback title is required"));
    }
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
    let exists: Option<String> = conn
        .query_row("SELECT id FROM teacher_feedback WHERE id=?1", params![id], |r| r.get(0))
        .optional()?;
    let content = input.content.unwrap_or_default();

    if let Some(_) = exists {
        let (existing_reviewed, existing_response): (i64, Option<String>) = conn.query_row(
            "SELECT reviewed, personal_response FROM teacher_feedback WHERE id=?1",
            params![id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )?;
        let reviewed = input
            .reviewed
            .map(|v| if v { 1 } else { 0 })
            .unwrap_or(existing_reviewed);
        let personal_response = input.personal_response.or(existing_response);
        conn.execute(
            "UPDATE teacher_feedback SET teacher_name=?1,date_received=?2,title=?3,content=?4,related_assignment_id=?5,related_test_id=?6,improvement_suggestions=?7,personal_response=?8,reviewed=?9,category=?10,updated_at=?11 WHERE id=?12",
            params![
                input.teacher_name,
                input.date_received,
                title,
                content,
                input.related_assignment_id,
                input.related_test_id,
                input.improvement_suggestions,
                personal_response,
                reviewed,
                input.category,
                now,
                id
            ],
        )?;
    } else {
        let reviewed = if input.reviewed.unwrap_or(false) { 1 } else { 0 };
        conn.execute(
            "INSERT INTO teacher_feedback (id,subject_id,teacher_name,date_received,title,content,related_assignment_id,related_test_id,improvement_suggestions,personal_response,reviewed,category,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14)",
            params![
                id,
                input.subject_id,
                input.teacher_name,
                input.date_received,
                title,
                content,
                input.related_assignment_id,
                input.related_test_id,
                input.improvement_suggestions,
                input.personal_response,
                reviewed,
                input.category,
                now,
                now
            ],
        )?;
        conn.execute(
            "INSERT INTO activity_logs (id,subject_id,entity_type,entity_id,action,title,details,created_at) VALUES (?1,?2,'teacher_feedback',?3,'created',?4,NULL,?5)",
            params![
                Uuid::new_v4().to_string(),
                input.subject_id,
                id,
                format!("Added feedback: {}", title),
                now
            ],
        )?;
    }
    let mut stmt = conn.prepare("SELECT * FROM teacher_feedback WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map)?)
}

#[tauri::command]
pub fn delete_teacher_feedback(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    conn.execute("DELETE FROM teacher_feedback WHERE id=?1", params![id])?;
    Ok(())
}
