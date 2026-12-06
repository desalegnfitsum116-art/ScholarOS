use rusqlite::params;
use tauri::State;
use uuid::Uuid;

use crate::{
    db::connection::DbState,
    error::AppError,
    models::test_result::{TestResult, TestResultInput},
};

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<TestResult> {
    Ok(TestResult {
        id: r.get("id")?,
        subject_id: r.get("subject_id")?,
        name: r.get("name")?,
        test_date: r.get("test_date")?,
        score: r.get("score")?,
        max_score: r.get("max_score")?,
        percentage: r.get("percentage")?,
        grade: r.get("grade")?,
        assessment_type: r.get("assessment_type")?,
        teacher_comments: r.get("teacher_comments")?,
        personal_reflection: r.get("personal_reflection")?,
        grading_scale: r.get("grading_scale")?,
        created_at: r.get("created_at")?,
        updated_at: r.get("updated_at")?,
    })
}

/// Percentages are always derived from the record's own score and maximum, so
/// subjects using different grading scales (raw marks, GPA, letter grades) stay
/// internally consistent and are never compared using an assumed scale.
fn calc_percentage(score: Option<f64>, max: Option<f64>) -> Option<f64> {
    match (score, max) {
        (Some(s), Some(m)) if m > 0.0 => Some((s / m) * 100.0),
        _ => None,
    }
}

#[tauri::command]
pub fn list_test_results(state: State<'_, DbState>, subject_id: String) -> Result<Vec<TestResult>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare(
        "SELECT * FROM test_results WHERE subject_id=?1 ORDER BY CASE WHEN test_date IS NULL THEN 1 ELSE 0 END, test_date DESC, created_at DESC",
    )?;
    let rows = stmt.query_map(params![subject_id], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_test_result(state: State<'_, DbState>, input: TestResultInput) -> Result<TestResult, AppError> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::new("Test name is required"));
    }
    let pct = calc_percentage(input.score, input.max_score);
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
    let exists: Option<String> = conn
        .query_row("SELECT id FROM test_results WHERE id=?1", params![id], |r| r.get(0))
        .ok();

    if exists.is_some() {
        conn.execute(
            "UPDATE test_results SET name=?1,test_date=?2,score=?3,max_score=?4,percentage=?5,grade=?6,assessment_type=?7,teacher_comments=?8,personal_reflection=?9,grading_scale=?10,updated_at=?11 WHERE id=?12",
            params![
                name,
                input.test_date,
                input.score,
                input.max_score,
                pct,
                input.grade,
                input.assessment_type,
                input.teacher_comments,
                input.personal_reflection,
                input.grading_scale,
                now,
                id
            ],
        )?;
    } else {
        conn.execute(
            "INSERT INTO test_results (id,subject_id,name,test_date,score,max_score,percentage,grade,assessment_type,teacher_comments,personal_reflection,grading_scale,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14)",
            params![
                id,
                input.subject_id,
                name,
                input.test_date,
                input.score,
                input.max_score,
                pct,
                input.grade,
                input.assessment_type,
                input.teacher_comments,
                input.personal_reflection,
                input.grading_scale,
                now,
                now
            ],
        )?;
        conn.execute(
            "INSERT INTO activity_logs (id,subject_id,entity_type,entity_id,action,title,details,created_at) VALUES (?1,?2,'test_result',?3,'created',?4,NULL,?5)",
            params![
                Uuid::new_v4().to_string(),
                input.subject_id,
                id,
                format!("Added test result: {}", name),
                now
            ],
        )?;
    }
    let mut stmt = conn.prepare("SELECT * FROM test_results WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map)?)
}

#[tauri::command]
pub fn delete_test_result(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    conn.execute("DELETE FROM test_results WHERE id=?1", params![id])?;
    Ok(())
}

#[tauri::command]
pub fn list_all_test_results(state: State<'_, DbState>) -> Result<Vec<TestResult>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare(
        "SELECT * FROM test_results ORDER BY CASE WHEN test_date IS NULL THEN 1 ELSE 0 END, test_date DESC, created_at DESC",
    )?;
    let rows = stmt.query_map([], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn percentage_uses_each_records_own_maximum() {
        assert_eq!(calc_percentage(Some(18.0), Some(20.0)), Some(90.0));
        assert_eq!(calc_percentage(Some(3.6), Some(4.0)), Some(90.0));
        assert_eq!(calc_percentage(Some(90.0), Some(100.0)), Some(90.0));
        assert_eq!(calc_percentage(Some(5.0), Some(0.0)), None);
        assert_eq!(calc_percentage(None, Some(100.0)), None);
    }
}
