use rusqlite::{params, OptionalExtension};
use tauri::State;
use uuid::Uuid;

use crate::{
    db::connection::DbState,
    error::AppError,
    models::academic_goal::{AcademicGoal, AcademicGoalInput},
};

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<AcademicGoal> {
    Ok(AcademicGoal {
        id: r.get("id")?,
        subject_id: r.get("subject_id")?,
        title: r.get("title")?,
        description: r.get("description")?,
        target_date: r.get("target_date")?,
        completed: r.get::<_, i64>("completed")? != 0,
        progress: r.get("progress")?,
        category: r.get("category")?,
        created_at: r.get("created_at")?,
        updated_at: r.get("updated_at")?,
    })
}

fn normalize_progress(progress: Option<f64>) -> Option<f64> {
    progress.map(|value| value.clamp(0.0, 100.0))
}

#[tauri::command]
pub fn list_academic_goals(state: State<'_, DbState>, subject_id: String) -> Result<Vec<AcademicGoal>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare(
        "SELECT * FROM academic_goals WHERE subject_id=?1 ORDER BY completed ASC, CASE WHEN target_date IS NULL THEN 1 ELSE 0 END, target_date ASC",
    )?;
    let rows = stmt.query_map(params![subject_id], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_academic_goal(state: State<'_, DbState>, input: AcademicGoalInput) -> Result<AcademicGoal, AppError> {
    let title = input.title.trim();
    if title.is_empty() {
        return Err(AppError::new("Goal title is required"));
    }
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
    let exists: Option<String> = conn
        .query_row("SELECT id FROM academic_goals WHERE id=?1", params![id], |r| r.get(0))
        .optional()?;

    let progress = normalize_progress(input.progress);

    if let Some(_) = exists {
        let (existing_completed, existing_progress): (i64, Option<f64>) = conn.query_row(
            "SELECT completed, progress FROM academic_goals WHERE id=?1",
            params![id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )?;
        let completed = input
            .completed
            .map(|v| if v { 1 } else { 0 })
            .unwrap_or(existing_completed);
        let progress = progress.or(existing_progress);
        conn.execute(
            "UPDATE academic_goals SET title=?1,description=?2,target_date=?3,completed=?4,progress=?5,category=?6,updated_at=?7 WHERE id=?8",
            params![title, input.description, input.target_date, completed, progress, input.category, now, id],
        )?;
    } else {
        let completed = if input.completed.unwrap_or(false) { 1 } else { 0 };
        conn.execute(
            "INSERT INTO academic_goals (id,subject_id,title,description,target_date,completed,progress,category,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)",
            params![id, input.subject_id, title, input.description, input.target_date, completed, progress, input.category, now, now],
        )?;
    }
    let mut stmt = conn.prepare("SELECT * FROM academic_goals WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map)?)
}

#[tauri::command]
pub fn delete_academic_goal(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    conn.execute("DELETE FROM academic_goals WHERE id=?1", params![id])?;
    Ok(())
}

#[tauri::command]
pub fn list_all_academic_goals(state: State<'_, DbState>) -> Result<Vec<AcademicGoal>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare(
        "SELECT * FROM academic_goals ORDER BY completed ASC, CASE WHEN target_date IS NULL THEN 1 ELSE 0 END, target_date ASC",
    )?;
    let rows = stmt.query_map([], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}
