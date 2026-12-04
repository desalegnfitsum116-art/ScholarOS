use rusqlite::params;
use tauri::State;
use uuid::Uuid;
use crate::{commands::attachments::cleanup_entity_attachments, db::connection::DbState, error::AppError, models::certificate::{Certificate, CertificateInput}};

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<Certificate> {
    Ok(Certificate { id:r.get("id")?, subject_id:r.get("subject_id")?, title:r.get("title")?, issuing_organization:r.get("issuing_organization")?, date_received:r.get("date_received")?, description:r.get("description")?, achievement_category:r.get("achievement_category")?, created_at:r.get("created_at")?, updated_at:r.get("updated_at")? })
}

#[tauri::command]
pub fn list_certificates(state: State<'_, DbState>, subject_id: String) -> Result<Vec<Certificate>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT * FROM certificates WHERE subject_id=?1 ORDER BY CASE WHEN date_received IS NULL THEN 1 ELSE 0 END, date_received DESC")?;
    let rows = stmt.query_map(params![subject_id], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_certificate(state: State<'_, DbState>, input: CertificateInput) -> Result<Certificate, AppError> {
    let title = input.title.trim();
    if title.is_empty() { return Err(AppError::new("Certificate title is required")); }
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
    let exists: Option<String> = conn.query_row("SELECT id FROM certificates WHERE id=?1", params![id], |r| r.get(0)).ok();
    if exists.is_some() {
        conn.execute("UPDATE certificates SET subject_id=?1,title=?2,issuing_organization=?3,date_received=?4,description=?5,achievement_category=?6,updated_at=?7 WHERE id=?8",
            params![input.subject_id,title,input.issuing_organization,input.date_received,input.description,input.achievement_category,now,id])?;
    } else {
        conn.execute("INSERT INTO certificates (id,subject_id,title,issuing_organization,date_received,description,achievement_category,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)",
            params![id,input.subject_id,title,input.issuing_organization,input.date_received,input.description,input.achievement_category,now,now])?;
        if let Some(sid) = &input.subject_id {
            conn.execute("INSERT INTO activity_logs (id,subject_id,entity_type,entity_id,action,title,details,created_at) VALUES (?1,?2,'certificate',?3,'created',?4,NULL,?5)",
                params![Uuid::new_v4().to_string(),sid,id,format!("Added certificate: {}",title),now])?;
        }
    }
    let mut stmt = conn.prepare("SELECT * FROM certificates WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map)?)
}

#[tauri::command]
pub fn delete_certificate(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    cleanup_entity_attachments(&conn, &state.attachments_dir, "certificate", &id)?;
    conn.execute("DELETE FROM certificates WHERE id=?1", params![id])?;
    Ok(())
}

#[tauri::command]
pub fn list_all_certificates(state: State<'_, DbState>) -> Result<Vec<Certificate>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare("SELECT * FROM certificates ORDER BY CASE WHEN date_received IS NULL THEN 1 ELSE 0 END, date_received DESC, created_at DESC")?;
    let rows = stmt.query_map([], map)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}
