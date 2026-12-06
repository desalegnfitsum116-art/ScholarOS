use rusqlite::{params, OptionalExtension};
use tauri::State;
use uuid::Uuid;

use crate::{
    db::connection::DbState,
    error::AppError,
    models::resource::{Resource, ResourceInput},
    services::tags,
};

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<Resource> {
    Ok(Resource {
        id: r.get("id")?,
        subject_id: r.get("subject_id")?,
        title: r.get("title")?,
        description: r.get("description")?,
        resource_type: r.get("resource_type")?,
        url: r.get("url")?,
        personal_comments: r.get("personal_comments")?,
        tags: tags::parse_tags(r.get("tags")?),
        created_at: r.get("created_at")?,
        updated_at: r.get("updated_at")?,
    })
}

#[tauri::command]
pub fn list_resources(state: State<'_, DbState>, subject_id: String) -> Result<Vec<Resource>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare(
        "SELECT * FROM resources WHERE subject_id=?1 ORDER BY created_at DESC",
    )?;
    let rows = stmt.query_map(params![subject_id], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_resource(state: State<'_, DbState>, input: ResourceInput) -> Result<Resource, AppError> {
    let title = input.title.trim();
    if title.is_empty() {
        return Err(AppError::new("Resource title is required"));
    }
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
    let exists: Option<String> = conn
        .query_row("SELECT id FROM resources WHERE id=?1", params![id], |r| r.get(0))
        .optional()?;
    let rtype = input.resource_type.unwrap_or_else(|| "other".to_string());
    let tags = tags::sanitize_tags(input.tags.unwrap_or_default());
    let tags_json = tags::tags_to_json(&tags);

    if exists.is_some() {
        conn.execute(
            "UPDATE resources SET title=?1,description=?2,resource_type=?3,url=?4,personal_comments=?5,tags=?6,updated_at=?7 WHERE id=?8",
            params![title, input.description, rtype, input.url, input.personal_comments, tags_json, now, id],
        )?;
    } else {
        conn.execute(
            "INSERT INTO resources (id,subject_id,title,description,resource_type,url,personal_comments,tags,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)",
            params![id, input.subject_id, title, input.description, rtype, input.url, input.personal_comments, tags_json, now, now],
        )?;
        conn.execute(
            "INSERT INTO activity_logs (id,subject_id,entity_type,entity_id,action,title,details,created_at) VALUES (?1,?2,'resource',?3,'created',?4,NULL,?5)",
            params![Uuid::new_v4().to_string(), input.subject_id, id, format!("Added resource: {}", title), now],
        )?;
    }
    let mut stmt = conn.prepare("SELECT * FROM resources WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map)?)
}

#[tauri::command]
pub fn delete_resource(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    conn.execute("DELETE FROM resources WHERE id=?1", params![id])?;
    Ok(())
}

#[tauri::command]
pub fn list_all_resources(state: State<'_, DbState>) -> Result<Vec<Resource>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT * FROM resources ORDER BY created_at DESC")?;
    let rows = stmt.query_map([], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}
