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
    // A backup may have been created by an older ScholarOS release. Bring its schema up to date.
    crate::db::migrations::run(&new_conn)?;
    *conn_guard = new_conn;
    drop(conn_guard);

    Ok(())
}

const EXPORT_TABLES: &[&str] = &[
    "subject_groups",
    "subjects",
    "notes",
    "note_folders",
    "assignments",
    "test_results",
    "resources",
    "teacher_feedback",
    "certificates",
    "revision_topics",
    "academic_goals",
    "timetable_entries",
    "calendar_events",
    "attachments",
    "tags",
    "record_tags",
    "app_settings",
    "activity_logs",
    "workspace_layouts",
    "workspace_blocks",
    "dashboard_layouts",
    "dashboard_widgets",
];

/// Tables are imported parent-first so foreign keys stay valid even when the
/// export came from a different ScholarOS install.
const IMPORT_ORDER: &[&str] = &[
    "subject_groups",
    "subjects",
    "note_folders",
    "notes",
    "assignments",
    "test_results",
    "resources",
    "teacher_feedback",
    "certificates",
    "revision_topics",
    "academic_goals",
    "timetable_entries",
    "calendar_events",
    "attachments",
    "tags",
    "record_tags",
    "app_settings",
    "activity_logs",
    "workspace_layouts",
    "workspace_blocks",
    "dashboard_layouts",
    "dashboard_widgets",
];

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

fn export_data_to(conn: &rusqlite::Connection, dest: &PathBuf) -> Result<(), AppError> {
    let mut data = serde_json::Map::new();
    for table in EXPORT_TABLES {
        data.insert((*table).to_string(), serde_json::Value::Array(dump_table(conn, table)?));
    }

    let export = serde_json::json!({
        "app": "ScholarOS",
        "exportVersion": 1,
        "exportedAt": chrono::Utc::now().to_rfc3339(),
        "tables": data
    });
    fs::write(dest, serde_json::to_string_pretty(&export)?)?;
    Ok(())
}

#[tauri::command]
pub fn export_data(state: State<'_, DbState>, destination_file: String) -> Result<String, AppError> {
    let dest = PathBuf::from(&destination_file);
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    export_data_to(&conn, &dest)?;
    Ok(dest.to_string_lossy().to_string())
}

fn import_data_from(conn: &mut rusqlite::Connection, source: &PathBuf) -> Result<(), AppError> {
    let content = fs::read_to_string(source)?;
    let export: serde_json::Value = serde_json::from_str(&content)?;
    if export.get("app").and_then(|v| v.as_str()) != Some("ScholarOS") {
        return Err(AppError::new("Invalid ScholarOS export file"));
    }
    let tables = export.get("tables").and_then(|v| v.as_object()).ok_or_else(|| AppError::new("Invalid export format: missing tables"))?;

    let tx = conn.transaction()?;

    // Import in dependency-safe order; use INSERT OR REPLACE so re-importing the
    // same export updates existing rows instead of duplicating them.
    for table in IMPORT_ORDER {
        if let Some(rows) = tables.get(*table).and_then(|v| v.as_array()) {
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

#[tauri::command]
pub fn import_data(state: State<'_, DbState>, source_file: String) -> Result<(), AppError> {
    let src = PathBuf::from(&source_file);
    let mut conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    import_data_from(&mut conn, &src)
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

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::params;
    use std::sync::atomic::{AtomicU64, Ordering};

    static TEST_COUNTER: AtomicU64 = AtomicU64::new(0);

    fn temp_dir() -> PathBuf {
        let id = TEST_COUNTER.fetch_add(1, Ordering::SeqCst);
        let dir = std::env::temp_dir().join(format!(
            "scholaros-export-test-{}-{id}",
            std::process::id()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn open_db(path: &std::path::Path) -> rusqlite::Connection {
        let conn = rusqlite::Connection::open(path).unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        crate::db::migrations::run(&conn).unwrap();
        conn
    }

    fn count(conn: &rusqlite::Connection, table: &str) -> i64 {
        conn.query_row(&format!("SELECT COUNT(*) FROM {table}"), [], |row| row.get(0)).unwrap()
    }

    #[test]
    fn export_and_import_round_trip_restores_every_table_without_duplicates() {
        let dir = temp_dir();
        let db = dir.join("scholaros.db");
        let export_file = dir.join("export.json");
        let mut conn = open_db(&db);

        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO subject_groups (id,name,color,position,created_at,updated_at) VALUES ('group-1','Sciences',NULL,0,?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO subjects (id,name,icon,color,status,group_id,is_favorite,sort_order,created_at,updated_at)
             VALUES ('subject-1','Biology','Microscope','#059669','active','group-1',1,0,?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO notes (id,subject_id,title,content,is_pinned,tags,created_at,updated_at)
             VALUES ('note-1','subject-1','Osmosis','Water moves.',1,'[\"Exams\"]',?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO test_results (id,subject_id,name,score,max_score,percentage,grading_scale,created_at,updated_at)
             VALUES ('test-1','subject-1','Cells quiz',18,20,90,'percentage',?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO workspace_layouts (id,subject_id,layout_name,created_at,updated_at) VALUES ('layout-1','subject-1','Default',?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO workspace_blocks (id,workspace_layout_id,block_type,block_position,block_size,is_visible,is_pinned,configuration,created_at,updated_at)
             VALUES ('block-1','layout-1','checklist',0,'large',1,0,'{\"items\":[]}',?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO dashboard_layouts (id,layout_name,created_at,updated_at) VALUES ('main-dashboard','Default',?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO dashboard_widgets (id,dashboard_layout_id,widget_type,widget_position,widget_size,is_visible,is_pinned,configuration,created_at,updated_at)
             VALUES ('widget-1','main-dashboard','my_subjects',0,'large',1,1,'{\"mode\":\"favorites\"}',?1,?1)",
            params![now],
        )
        .unwrap();

        export_data_to(&conn, &export_file).unwrap();
        assert!(export_file.exists());

        // Wipe everything the export should restore.
        for table in ["dashboard_widgets", "dashboard_layouts", "workspace_blocks", "workspace_layouts", "test_results", "notes", "subjects", "subject_groups"] {
            conn.execute(&format!("DELETE FROM {table}"), []).unwrap();
        }
        assert_eq!(count(&conn, "subjects"), 0);

        import_data_from(&mut conn, &export_file).unwrap();

        assert_eq!(count(&conn, "subject_groups"), 1);
        assert_eq!(count(&conn, "subjects"), 1);
        assert_eq!(count(&conn, "notes"), 1);
        assert_eq!(count(&conn, "test_results"), 1);
        assert_eq!(count(&conn, "workspace_layouts"), 1);
        assert_eq!(count(&conn, "workspace_blocks"), 1);
        assert_eq!(count(&conn, "dashboard_layouts"), 1);
        assert_eq!(count(&conn, "dashboard_widgets"), 1);

        let note: (String, String, i64) = conn
            .query_row("SELECT title, tags, is_pinned FROM notes WHERE id='note-1'", [], |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?))
            })
            .unwrap();
        assert_eq!(note.0, "Osmosis");
        assert_eq!(note.1, "[\"Exams\"]");
        assert_eq!(note.2, 1);

        let subject: (Option<String>, i64) = conn
            .query_row("SELECT group_id, is_favorite FROM subjects WHERE id='subject-1'", [], |row| Ok((row.get(0)?, row.get(1)?)))
            .unwrap();
        assert_eq!(subject.0.as_deref(), Some("group-1"));
        assert_eq!(subject.1, 1);

        // Importing the same file again updates rows instead of duplicating them.
        import_data_from(&mut conn, &export_file).unwrap();
        assert_eq!(count(&conn, "subjects"), 1);
        assert_eq!(count(&conn, "workspace_blocks"), 1);
        assert_eq!(count(&conn, "dashboard_widgets"), 1);
    }

    #[test]
    fn import_rejects_files_that_are_not_scholaros_exports() {
        let dir = temp_dir();
        let db = dir.join("scholaros.db");
        let bogus = dir.join("bogus.json");
        let mut conn = open_db(&db);
        fs::write(&bogus, r#"{"app":"SomethingElse","tables":{}}"#).unwrap();

        assert!(import_data_from(&mut conn, &bogus).is_err());
        assert_eq!(count(&conn, "subjects"), 0);

        fs::write(&bogus, "not json at all").unwrap();
        assert!(import_data_from(&mut conn, &bogus).is_err());
    }

    #[test]
    fn export_includes_the_v11_personalization_tables() {
        let dir = temp_dir();
        let db = dir.join("scholaros.db");
        let export_file = dir.join("export.json");
        let conn = open_db(&db);

        export_data_to(&conn, &export_file).unwrap();
        let raw = fs::read_to_string(&export_file).unwrap();
        let parsed: serde_json::Value = serde_json::from_str(&raw).unwrap();
        let tables = parsed.get("tables").and_then(|v| v.as_object()).unwrap();
        for required in [
            "subject_groups",
            "workspace_layouts",
            "workspace_blocks",
            "dashboard_layouts",
            "dashboard_widgets",
            "tags",
            "record_tags",
        ] {
            assert!(tables.contains_key(required), "export is missing {required}");
        }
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
