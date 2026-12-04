use std::{fs, path::PathBuf, sync::Mutex};
use rusqlite::Connection;
use tauri::{AppHandle, Manager};
use crate::error::AppError;

pub struct DbState {
    pub conn: Mutex<Connection>,
    pub db_path: PathBuf,
    pub attachments_dir: PathBuf,
}

pub fn init(app: &AppHandle) -> Result<DbState, AppError> {
    let app_dir = app.path().app_data_dir().map_err(|e| AppError::new(format!("Failed to resolve app data directory: {e}")))?;
    fs::create_dir_all(&app_dir)?;
    let attachments_dir = app_dir.join("attachments");
    fs::create_dir_all(&attachments_dir)?;
    let db_path = app_dir.join("scholaros.db");

    let conn = Connection::open(&db_path)?;
    conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;")?;

    let state = DbState {
        conn: Mutex::new(conn),
        db_path,
        attachments_dir,
    };
    Ok(state)
}
