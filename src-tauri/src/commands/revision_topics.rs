use rusqlite::{params, OptionalExtension};
use tauri::State;
use uuid::Uuid;

use crate::{
    db::connection::DbState,
    error::AppError,
    models::revision_topic::{ChecklistItem, RevisionTopic, RevisionTopicInput},
};

fn parse_checklist(raw: Option<String>) -> Vec<ChecklistItem> {
    raw.and_then(|value| serde_json::from_str::<Vec<ChecklistItem>>(&value).ok())
        .unwrap_or_default()
}

/// Keep checklist entries useful: drop blank text, cap the list, and make sure
/// every entry has a stable id so the UI can toggle items reliably.
fn sanitize_checklist(items: Vec<ChecklistItem>) -> Vec<ChecklistItem> {
    let mut out = Vec::new();
    for item in items {
        let text = item.text.trim();
        if text.is_empty() {
            continue;
        }
        out.push(ChecklistItem {
            id: if item.id.trim().is_empty() {
                Uuid::new_v4().to_string()
            } else {
                item.id
            },
            text: text.chars().take(200).collect(),
            done: item.done,
        });
        if out.len() >= 50 {
            break;
        }
    }
    out
}

fn checklist_json(items: &[ChecklistItem]) -> String {
    serde_json::to_string(items).unwrap_or_else(|_| "[]".to_string())
}

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<RevisionTopic> {
    Ok(RevisionTopic {
        id: r.get("id")?,
        subject_id: r.get("subject_id")?,
        title: r.get("title")?,
        description: r.get("description")?,
        completed: r.get::<_, i64>("completed")? != 0,
        is_pinned: r.get::<_, i64>("is_pinned")? != 0,
        checklist: parse_checklist(r.get("checklist")?),
        created_at: r.get("created_at")?,
        updated_at: r.get("updated_at")?,
    })
}

#[tauri::command]
pub fn list_revision_topics(state: State<'_, DbState>, subject_id: String) -> Result<Vec<RevisionTopic>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare(
        "SELECT * FROM revision_topics WHERE subject_id=?1 ORDER BY is_pinned DESC, completed ASC, created_at DESC",
    )?;
    let rows = stmt.query_map(params![subject_id], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn list_all_revision_topics(state: State<'_, DbState>) -> Result<Vec<RevisionTopic>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare(
        "SELECT * FROM revision_topics ORDER BY is_pinned DESC, completed ASC, created_at DESC",
    )?;
    let rows = stmt.query_map([], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_revision_topic(state: State<'_, DbState>, input: RevisionTopicInput) -> Result<RevisionTopic, AppError> {
    let title = input.title.trim();
    if title.is_empty() {
        return Err(AppError::new("Topic title is required"));
    }
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
    let exists = conn
        .query_row(
            "SELECT completed, is_pinned, checklist FROM revision_topics WHERE id=?1",
            params![id],
            |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, i64>(1)?,
                    row.get::<_, String>(2)?,
                ))
            },
        )
        .optional()?;

    if let Some((existing_completed, existing_pinned, existing_checklist)) = exists {
        let completed = input
            .completed
            .map(|v| if v { 1 } else { 0 })
            .unwrap_or(existing_completed);
        let pinned = input
            .is_pinned
            .map(|v| if v { 1 } else { 0 })
            .unwrap_or(existing_pinned);
        let checklist = match input.checklist {
            Some(items) => sanitize_checklist(items),
            None => parse_checklist(Some(existing_checklist)),
        };
        conn.execute(
            "UPDATE revision_topics SET title=?1,description=?2,completed=?3,is_pinned=?4,checklist=?5,updated_at=?6 WHERE id=?7",
            params![title, input.description, completed, pinned, checklist_json(&checklist), now, id],
        )?;
    } else {
        let completed = if input.completed.unwrap_or(false) { 1 } else { 0 };
        let pinned = if input.is_pinned.unwrap_or(false) { 1 } else { 0 };
        let checklist = sanitize_checklist(input.checklist.unwrap_or_default());
        conn.execute(
            "INSERT INTO revision_topics (id,subject_id,title,description,completed,is_pinned,checklist,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)",
            params![id, input.subject_id, title, input.description, completed, pinned, checklist_json(&checklist), now, now],
        )?;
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
