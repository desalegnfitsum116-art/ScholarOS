use base64::{engine::general_purpose, Engine as _};
use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};
use tauri::{AppHandle, State};
use crate::{db::connection::DbState, error::AppError};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IntegrityReport {
    pub ok: bool,
    pub integrity_check: String,
    pub foreign_key_violations: i64,
    pub missing_attachment_files: Vec<String>,
    pub orphan_attachments: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupManifest {
    pub app: String,
    pub version: u32,
    pub created_at: String,
    pub db_file: String,
    pub attachments_dir: String,
}

fn copy_dir_recursive(src: &PathBuf, dst: &PathBuf) -> Result<(), AppError> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let path = entry.path();
        let target = dst.join(entry.file_name());
        if path.is_dir() {
            copy_dir_recursive(&path, &target)?;
        } else if path.is_file() {
            fs::copy(&path, &target)?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn check_integrity(state: State<'_, DbState>) -> Result<IntegrityReport, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let integrity_check: String = conn.query_row("PRAGMA integrity_check", [], |r| r.get(0)).unwrap_or_else(|_| "error".to_string());
    let foreign_key_violations: i64 = conn.query_row("SELECT COUNT(*) FROM pragma_foreign_key_check", [], |r| r.get(0)).unwrap_or(0);

    let mut missing_attachment_files = Vec::new();
    let mut stmt = conn.prepare("SELECT relative_path, stored_name FROM attachments")?;
    let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
    let mut seen_stored = std::collections::HashSet::new();
    for row in rows {
        let (rel, stored) = row?;
        seen_stored.insert(stored.clone());
        let full = state.attachments_dir.join(&stored);
        if !full.exists() {
            missing_attachment_files.push(rel);
        }
    }
    drop(stmt);

    let mut orphan_attachments = Vec::new();
    if let Ok(entries) = fs::read_dir(&state.attachments_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                    if !seen_stored.contains(name) {
                        orphan_attachments.push(name.to_string());
                    }
                }
            }
        }
    }

    let ok = integrity_check == "ok" && foreign_key_violations == 0 && missing_attachment_files.is_empty();
    Ok(IntegrityReport { ok, integrity_check, foreign_key_violations, missing_attachment_files, orphan_attachments })
}

#[tauri::command]
pub fn create_backup(state: State<'_, DbState>, destination_dir: String) -> Result<String, AppError> {
    let dest = PathBuf::from(&destination_dir);
    if !dest.exists() {
        return Err(AppError::new("Selected backup destination does not exist"));
    }
    let timestamp = chrono::Utc::now().format("%Y%m%d-%H%M%S").to_string();
    let backup_dir = dest.join(format!("ScholarOS-backup-{timestamp}"));
    fs::create_dir_all(&backup_dir)?;
    let attachments_backup = backup_dir.join("attachments");
    fs::create_dir_all(&attachments_backup)?;

    // Safely backup DB using VACUUM INTO
    let db_backup_path = backup_dir.join("scholaros.db");
    let db_backup_str = db_backup_path.to_string_lossy().replace('\'', "''");
    {
        let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
        conn.execute_batch(&format!("VACUUM INTO '{db_backup_str}'"))?;
    }

    // Copy attachments
    if state.attachments_dir.exists() {
        copy_dir_recursive(&state.attachments_dir, &attachments_backup)?;
    }

    let manifest = BackupManifest {
        app: "ScholarOS".to_string(),
        version: 1,
        created_at: chrono::Utc::now().to_rfc3339(),
        db_file: "scholaros.db".to_string(),
        attachments_dir: "attachments".to_string(),
    };
    fs::write(backup_dir.join("manifest.json"), serde_json::to_string_pretty(&manifest)?)?;

    Ok(backup_dir.to_string_lossy().to_string())
}

#[tauri::command]
pub fn restore_backup(state: State<'_, DbState>, backup_dir: String) -> Result<(), AppError> {
    let src = PathBuf::from(&backup_dir);
    let manifest_path = src.join("manifest.json");
    let db_src = src.join("scholaros.db");
    let attachments_src = src.join("attachments");
    if !manifest_path.exists() || !db_src.exists() {
        return Err(AppError::new("Invalid backup: manifest.json or scholaros.db missing"));
    }
    let manifest: BackupManifest = serde_json::from_str(&fs::read_to_string(&manifest_path)?)?;
    if manifest.app != "ScholarOS" {
        return Err(AppError::new("Invalid backup manifest"));
    }

    // Validate backup DB can be opened and has basic schema
    {
        let test_conn = rusqlite::Connection::open(&db_src)?;
        let _: i64 = test_conn.query_row("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='subjects'", [], |r| r.get(0))?;
    }

    // Replace DB - close connection by taking lock and replacing? We can't drop conn inside Mutex easily.
    // Instead: checkpoint, copy file over, then reopen by creating new connection in place.
    let mut conn_guard = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    // Flush WAL
    let _ = conn_guard.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");
    // Replace connection with a temp closed state by opening in-memory? Not possible directly.
    // We'll copy files then ask user to restart - but better to reopen. Use std::mem::replace.
    let old_conn = std::mem::replace(&mut *conn_guard, rusqlite::Connection::open_in_memory()?);
    drop(old_conn);

    // Copy DB file and WAL/SHM cleanup
    fs::copy(&db_src, &state.db_path)?;
    let wal = PathBuf::from(format!("{}-wal", state.db_path.to_string_lossy()));
    let shm = PathBuf::from(format!("{}-shm", state.db_path.to_string_lossy()));
    let _ = fs::remove_file(wal);
    let _ = fs::remove_file(shm);

    // Replace attachments
    if state.attachments_dir.exists() {
        fs::remove_dir_all(&state.attachments_dir)?;
    }
    fs::create_dir_all(&state.attachments_dir)?;
    if attachments_src.exists() {
        copy_dir_recursive(&attachments_src, &state.attachments_dir)?;
    }

    // Reopen DB
    let new_conn = rusqlite::Connection::open(&state.db_path)?;
    new_conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;")?;
    *conn_guard = new_conn;
    drop(conn_guard);

    Ok(())
}

#[tauri::command]
pub fn export_data(state: State<'_, DbState>, destination_file: String) -> Result<String, AppError> {
    let dest = PathBuf::from(&destination_file);
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;

    fn dump_table(conn: &rusqlite::Connection, table: &str) -> Result<Vec<serde_json::Value>, AppError> {
        let mut stmt = conn.prepare(&format!("SELECT * FROM {table}"))?;
        let col_names: Vec<String> = stmt.column_names().iter().map(|s| s.to_string()).collect();
        let rows = stmt.query_map([], |r| {
            let mut obj = serde_json::Map::new();
            for (i, col) in col_names.iter().enumerate() {
                let val: rusqlite::types::Value = r.get(i)?;
                let j = match val {
                    rusqlite::types::Value::Null => serde_json::Value::Null,
                    rusqlite::types::Value::Integer(v) => serde_json::json!(v),
                    rusqlite::types::Value::Real(v) => serde_json::json!(v),
                    rusqlite::types::Value::Text(v) => serde_json::Value::String(v),
                    rusqlite::types::Value::Blob(v) => serde_json::Value::String(general_purpose::STANDARD.encode(v)),
                };
                obj.insert(col.clone(), j);
            }
            Ok(serde_json::Value::Object(obj))
        })?;
        Ok(rows.collect::<Result<Vec<_>, _>>()?)
    }

    let tables = vec!["subjects","notes","note_folders","assignments","test_results","resources","teacher_feedback","certificates","revision_topics","academic_goals","timetable_entries","calendar_events","attachments","tags","record_tags","app_settings","activity_logs"];
    let mut data = serde_json::Map::new();
    for t in &tables {
        data.insert(t.to_string(), serde_json::Value::Array(dump_table(&conn, t)?));
    }

    let export = serde_json::json!({
        "app": "ScholarOS",
        "exportVersion": 1,
        "exportedAt": chrono::Utc::now().to_rfc3339(),
        "tables": data
    });
    fs::write(&dest, serde_json::to_string_pretty(&export)?)?;
    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command]
pub fn import_data(state: State<'_, DbState>, source_file: String) -> Result<(), AppError> {
    let src = PathBuf::from(&source_file);
    let content = fs::read_to_string(&src)?;
    let export: serde_json::Value = serde_json::from_str(&content)?;
    if export.get("app").and_then(|v| v.as_str()) != Some("ScholarOS") {
        return Err(AppError::new("Invalid ScholarOS export file"));
    }
    let tables = export.get("tables").and_then(|v| v.as_object()).ok_or_else(|| AppError::new("Invalid export format: missing tables"))?;

    let mut conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let tx = conn.transaction()?;

    // Import in dependency-safe order; use INSERT OR REPLACE
    let ordered = vec!["subjects","note_folders","notes","assignments","test_results","resources","teacher_feedback","certificates","revision_topics","academic_goals","timetable_entries","calendar_events","attachments","tags","record_tags","app_settings","activity_logs"];
    for table in ordered {
        if let Some(rows) = tables.get(table).and_then(|v| v.as_array()) {
            for row in rows {
                let obj = row.as_object().ok_or_else(|| AppError::new("Invalid row format"))?;
                let cols: Vec<String> = obj.keys().cloned().collect();
                if cols.is_empty() { continue; }
                let placeholders: Vec<String> = (1..=cols.len()).map(|i| format!("?{i}")).collect();
                let sql = format!("INSERT OR REPLACE INTO {table} ({}) VALUES ({})", cols.join(","), placeholders.join(","));
                let mut stmt = tx.prepare(&sql)?;
                let values: Vec<rusqlite::types::Value> = cols.iter().map(|c| json_to_sql(obj.get(c).unwrap_or(&serde_json::Value::Null))).collect();
                stmt.execute(rusqlite::params_from_iter(values.iter()))?;
            }
        }
    }
    tx.commit()?;
    Ok(())
}

fn json_to_sql(v: &serde_json::Value) -> rusqlite::types::Value {
    match v {
        serde_json::Value::Null => rusqlite::types::Value::Null,
        serde_json::Value::Bool(b) => rusqlite::types::Value::Integer(if *b { 1 } else { 0 }),
        serde_json::Value::Number(n) => {
            if let Some(i) = n.as_i64() { rusqlite::types::Value::Integer(i) }
            else if let Some(f) = n.as_f64() { rusqlite::types::Value::Real(f) }
            else { rusqlite::types::Value::Text(n.to_string()) }
        }
        serde_json::Value::String(s) => rusqlite::types::Value::Text(s.clone()),
        _ => rusqlite::types::Value::Text(v.to_string()),
    }
}

#[tauri::command]
pub fn pick_directory(app: AppHandle) -> Result<Option<String>, AppError> {
    use tauri_plugin_dialog::DialogExt;
    let picked = app.dialog().file().blocking_pick_folder();
    Ok(picked.map(|p| p.to_string()))
}

#[tauri::command]
pub fn pick_export_file(app: AppHandle) -> Result<Option<String>, AppError> {
    use tauri_plugin_dialog::DialogExt;
    let picked = app.dialog().file().add_filter("ScholarOS Export", &["json"]).set_file_name("scholaros-export.json").blocking_save_file();
    Ok(picked.map(|p| p.to_string()))
}

#[tauri::command]
pub fn pick_import_file(app: AppHandle) -> Result<Option<String>, AppError> {
    use tauri_plugin_dialog::DialogExt;
    let picked = app.dialog().file().add_filter("ScholarOS Export", &["json"]).blocking_pick_file();
    Ok(picked.map(|p| p.to_string()))
}
