use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;
use crate::{db::connection::DbState, error::AppError};

#[derive(Debug, Serialize, Deserialize)]
pub struct SettingEntry {
    pub key: String,
    pub value: String,
    pub updated_at: String,
}

#[tauri::command]
pub fn get_setting(state: State<'_, DbState>, key: String) -> Result<Option<String>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    let mut stmt = conn.prepare("SELECT value FROM app_settings WHERE key = ?1")?;
    let mut rows = stmt.query(params![key])?;
    if let Some(row) = rows.next()? {
        let value: String = row.get(0)?;
        return Ok(Some(value));
    }
    Ok(None)
}

#[tauri::command]
pub fn set_setting(state: State<'_, DbState>, key: String, value: String) -> Result<(), AppError> {
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    conn.execute(
        "INSERT INTO app_settings (key, value, updated_at) VALUES (?1, ?2, ?3)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
        params![key, value, now],
    )?;
    Ok(())
}

#[tauri::command]
pub fn list_settings(state: State<'_, DbState>) -> Result<Vec<SettingEntry>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    let mut stmt = conn.prepare("SELECT key, value, updated_at FROM app_settings ORDER BY key ASC")?;
    let rows = stmt.query_map([], |row| Ok(SettingEntry { key: row.get(0)?, value: row.get(1)?, updated_at: row.get(2)? }))?;
    let mut out = Vec::new();
    for row in rows { out.push(row?); }
    Ok(out)
}
