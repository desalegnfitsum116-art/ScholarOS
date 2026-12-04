use base64::{engine::general_purpose, Engine as _};
use rusqlite::{params, Connection};
use serde::Serialize;
use std::path::Path;
use tauri::State;
use uuid::Uuid;
use crate::{db::connection::DbState, error::AppError};

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Attachment {
    pub id: String, pub entity_type: String, pub entity_id: String, pub original_name: String,
    pub stored_name: String, pub relative_path: String, pub mime_type: Option<String>, pub size_bytes: Option<i64>, pub created_at: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AttachmentData {
    pub mime_type: String,
    pub data_base64: String,
    pub original_name: String,
}

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<Attachment> {
    Ok(Attachment { id:r.get("id")?, entity_type:r.get("entity_type")?, entity_id:r.get("entity_id")?, original_name:r.get("original_name")?, stored_name:r.get("stored_name")?, relative_path:r.get("relative_path")?, mime_type:r.get("mime_type")?, size_bytes:r.get("size_bytes")?, created_at:r.get("created_at")? })
}

pub fn cleanup_entity_attachments(conn: &Connection, attachments_dir: &Path, entity_type: &str, entity_id: &str) -> Result<(), AppError> {
    let mut stmt = conn.prepare("SELECT stored_name FROM attachments WHERE entity_type=?1 AND entity_id=?2")?;
    let names: Vec<String> = stmt.query_map(params![entity_type, entity_id], |r| r.get(0))?.collect::<Result<Vec<_>, _>>()?;
    drop(stmt);
    for name in names {
        let _ = std::fs::remove_file(attachments_dir.join(name));
    }
    conn.execute("DELETE FROM attachments WHERE entity_type=?1 AND entity_id=?2", params![entity_type, entity_id])?;
    Ok(())
}

pub fn cleanup_entity_attachments_bulk(conn: &Connection, attachments_dir: &Path, entity_type: &str, entity_ids: &[String]) -> Result<(), AppError> {
    for id in entity_ids {
        cleanup_entity_attachments(conn, attachments_dir, entity_type, id)?;
    }
    Ok(())
}

#[tauri::command]
pub fn import_attachment(state: State<'_, DbState>, entity_type: String, entity_id: String, file_name: String, mime_type: Option<String>, bytes: Vec<u8>) -> Result<Attachment, AppError> {
    let ext = std::path::Path::new(&file_name).extension().and_then(|e| e.to_str()).unwrap_or("bin");
    let stored_name = format!("{}.{}", Uuid::new_v4(), ext);
    let rel = format!("attachments/{}", stored_name);
    let full = state.attachments_dir.join(&stored_name);
    std::fs::write(&full, &bytes)?;
    let now = chrono::Utc::now().to_rfc3339();
    let id = Uuid::new_v4().to_string();
    let size = bytes.len() as i64;
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    conn.execute("INSERT INTO attachments (id,entity_type,entity_id,original_name,stored_name,relative_path,mime_type,size_bytes,created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)",
        params![id,entity_type,entity_id,file_name,stored_name,rel,mime_type,size,now])?;
    let mut stmt = conn.prepare("SELECT * FROM attachments WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map)?)
}

#[tauri::command]
pub fn list_attachments(state: State<'_, DbState>, entity_type: String, entity_id: String) -> Result<Vec<Attachment>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT * FROM attachments WHERE entity_type=?1 AND entity_id=?2 ORDER BY created_at DESC")?;
    let rows = stmt.query_map(params![entity_type, entity_id], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn read_attachment_data(state: State<'_, DbState>, id: String) -> Result<AttachmentData, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT original_name, stored_name, mime_type FROM attachments WHERE id=?1")?;
    let (original_name, stored_name, mime_type): (String,String,Option<String>) = stmt.query_row(params![id], |r| Ok((r.get(0)?,r.get(1)?,r.get(2)?)))?;
    drop(stmt);
    let path = state.attachments_dir.join(stored_name);
    let bytes = std::fs::read(path)?;
    let mime = mime_type.unwrap_or_else(|| "application/octet-stream".to_string());
    Ok(AttachmentData { mime_type: mime, data_base64: general_purpose::STANDARD.encode(bytes), original_name })
}

#[tauri::command]
pub fn delete_attachment(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT stored_name FROM attachments WHERE id=?1")?;
    let stored: String = stmt.query_row(params![id], |r| r.get(0)).map_err(|_| AppError::new("Attachment not found"))?;
    drop(stmt);
    let path = state.attachments_dir.join(stored);
    let _ = std::fs::remove_file(path);
    conn.execute("DELETE FROM attachments WHERE id=?1", params![id])?;
    Ok(())
}
