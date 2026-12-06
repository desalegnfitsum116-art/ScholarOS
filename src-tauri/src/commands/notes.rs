use rusqlite::{params, OptionalExtension};
use tauri::State;
use uuid::Uuid;

use crate::{
    db::connection::DbState,
    error::AppError,
    models::note::{Note, NoteFolder, NoteFolderInput, NoteInput},
    services::tags,
};

fn map_note(row: &rusqlite::Row<'_>) -> rusqlite::Result<Note> {
    Ok(Note {
        id: row.get("id")?,
        subject_id: row.get("subject_id")?,
        folder_id: row.get("folder_id")?,
        title: row.get("title")?,
        content: row.get("content")?,
        is_pinned: row.get::<_, i64>("is_pinned")? != 0,
        tags: tags::parse_tags(row.get("tags")?),
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

fn map_folder(row: &rusqlite::Row<'_>) -> rusqlite::Result<NoteFolder> {
    Ok(NoteFolder {
        id: row.get("id")?,
        subject_id: row.get("subject_id")?,
        parent_id: row.get("parent_id")?,
        name: row.get("name")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

fn clean_optional(value: Option<String>) -> Option<String> {
    value.and_then(|value| {
        let trimmed = value.trim();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.to_string())
        }
    })
}

/// A folder must belong to the same subject as the note it is attached to.
/// Empty strings are treated as "no folder".
fn normalize_folder(
    conn: &rusqlite::Connection,
    subject_id: &str,
    folder_id: Option<String>,
) -> Result<Option<String>, AppError> {
    let folder_id = clean_optional(folder_id);
    if let Some(folder_id) = folder_id.as_deref() {
        let owner: Option<String> = conn
            .query_row(
                "SELECT subject_id FROM note_folders WHERE id = ?1",
                params![folder_id],
                |row| row.get(0),
            )
            .optional()?;
        match owner {
            Some(owner) if owner == subject_id => {}
            Some(_) => return Err(AppError::new("Note folder belongs to a different subject")),
            None => return Err(AppError::new("Note folder not found")),
        }
    }
    Ok(folder_id)
}

#[tauri::command]
pub fn list_notes(state: State<'_, DbState>, subject_id: String) -> Result<Vec<Note>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare(
        "SELECT * FROM notes WHERE subject_id=?1 ORDER BY is_pinned DESC, updated_at DESC",
    )?;
    let rows = stmt.query_map(params![subject_id], map_note)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn list_all_notes(state: State<'_, DbState>) -> Result<Vec<Note>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt =
        conn.prepare("SELECT * FROM notes ORDER BY is_pinned DESC, updated_at DESC")?;
    let rows = stmt.query_map([], map_note)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_note(state: State<'_, DbState>, input: NoteInput) -> Result<Note, AppError> {
    let title = input.title.trim();
    if title.is_empty() {
        return Err(AppError::new("Note title is required"));
    }
    let now = chrono::Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());

    let existing = conn
        .query_row(
            "SELECT content, is_pinned, tags FROM notes WHERE id=?1",
            params![id],
            |row| {
                Ok((
                    row.get::<_, String>("content")?,
                    row.get::<_, i64>("is_pinned")?,
                    row.get::<_, String>("tags")?,
                ))
            },
        )
        .optional()?;

    let folder_id = normalize_folder(&conn, &input.subject_id, input.folder_id)?;

    if let Some((existing_content, existing_pinned, existing_tags)) = existing {
        // Never wipe a note body when a caller updates only metadata (for
        // example toggling the pin). Callers that mean to clear the body send "".
        let content = input.content.unwrap_or(existing_content);
        let pinned = input
            .is_pinned
            .map(|value| if value { 1 } else { 0 })
            .unwrap_or(existing_pinned);
        let tags = match input.tags {
            Some(list) => tags::sanitize_tags(list),
            None => tags::parse_tags(Some(existing_tags)),
        };
        conn.execute(
            "UPDATE notes SET title=?1, content=?2, folder_id=?3, is_pinned=?4, tags=?5, updated_at=?6 WHERE id=?7",
            params![title, content, folder_id, pinned, tags::tags_to_json(&tags), now, id],
        )?;
    } else {
        let content = input.content.unwrap_or_default();
        let pinned = if input.is_pinned.unwrap_or(false) { 1 } else { 0 };
        let tags = tags::sanitize_tags(input.tags.unwrap_or_default());
        conn.execute(
            "INSERT INTO notes (id,subject_id,folder_id,title,content,is_pinned,tags,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)",
            params![
                id,
                input.subject_id,
                folder_id,
                title,
                content,
                pinned,
                tags::tags_to_json(&tags),
                now,
                now
            ],
        )?;
        conn.execute(
            "INSERT INTO activity_logs (id,subject_id,entity_type,entity_id,action,title,details,created_at) VALUES (?1,?2,'note',?3,'created',?4,NULL,?5)",
            params![
                Uuid::new_v4().to_string(),
                input.subject_id,
                id,
                format!("Created note: {}", title),
                now
            ],
        )?;
    }

    let mut stmt = conn.prepare("SELECT * FROM notes WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map_note)?)
}

#[tauri::command]
pub fn delete_note(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    conn.execute("DELETE FROM notes WHERE id=?1", params![id])?;
    Ok(())
}

#[tauri::command]
pub fn list_note_folders(
    state: State<'_, DbState>,
    subject_id: String,
) -> Result<Vec<NoteFolder>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let mut stmt = conn.prepare(
        "SELECT * FROM note_folders WHERE subject_id=?1 ORDER BY name COLLATE NOCASE ASC, created_at ASC",
    )?;
    let rows = stmt.query_map(params![subject_id], map_folder)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn save_note_folder(
    state: State<'_, DbState>,
    input: NoteFolderInput,
) -> Result<NoteFolder, AppError> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::new("Folder name is required"));
    }
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let now = chrono::Utc::now().to_rfc3339();
    let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());

    let subject_exists: Option<String> = conn
        .query_row("SELECT id FROM subjects WHERE id=?1", params![input.subject_id], |row| {
            row.get(0)
        })
        .optional()?;
    if subject_exists.is_none() {
        return Err(AppError::new("Subject not found"));
    }

    let parent_id = clean_optional(input.parent_id);
    if let Some(parent_id) = parent_id.as_deref() {
        if parent_id == id {
            return Err(AppError::new("A folder cannot be its own parent"));
        }
        let owner: Option<String> = conn
            .query_row(
                "SELECT subject_id FROM note_folders WHERE id=?1",
                params![parent_id],
                |row| row.get(0),
            )
            .optional()?;
        if owner.as_deref() != Some(input.subject_id.as_str()) {
            return Err(AppError::new("Parent folder not found for this subject"));
        }
    }

    let exists: Option<String> = conn
        .query_row("SELECT id FROM note_folders WHERE id=?1", params![id], |row| row.get(0))
        .optional()?;

    if exists.is_some() {
        conn.execute(
            "UPDATE note_folders SET name=?1, parent_id=?2, updated_at=?3 WHERE id=?4",
            params![name, parent_id, now, id],
        )?;
    } else {
        conn.execute(
            "INSERT INTO note_folders (id,subject_id,parent_id,name,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6)",
            params![id, input.subject_id, parent_id, name, now, now],
        )?;
    }

    let mut stmt = conn.prepare("SELECT * FROM note_folders WHERE id=?1")?;
    Ok(stmt.query_row(params![id], map_folder)?)
}

/// Deleting a folder never deletes notes or child folders. Notes become
/// unfolded and nested folders are promoted to the root.
#[tauri::command]
pub fn delete_note_folder(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    let tx = conn.unchecked_transaction()?;
    tx.execute("UPDATE notes SET folder_id=NULL WHERE folder_id=?1", params![id])?;
    tx.execute("UPDATE note_folders SET parent_id=NULL WHERE parent_id=?1", params![id])?;
    let affected = tx.execute("DELETE FROM note_folders WHERE id=?1", params![id])?;
    if affected == 0 {
        tx.rollback()?;
        return Err(AppError::new("Note folder not found"));
    }
    tx.commit()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicU64, Ordering};

    static TEST_COUNTER: AtomicU64 = AtomicU64::new(0);

    fn temp_db_path() -> PathBuf {
        let id = TEST_COUNTER.fetch_add(1, Ordering::SeqCst);
        let dir = std::env::temp_dir().join(format!(
            "scholaros-notes-test-{}-{id}",
            std::process::id()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir.join("notes-test.db")
    }

    fn open_db(path: &std::path::Path) -> rusqlite::Connection {
        let conn = rusqlite::Connection::open(path).unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        crate::db::migrations::run(&conn).unwrap();
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO subjects (id,name,icon,color,status,created_at,updated_at) VALUES ('subject-1','Biology','BookOpen','#4F46E5','active',?1,?1)",
            params![now],
        )
        .unwrap();
        conn
    }

    fn save(conn: &rusqlite::Connection, input: NoteInput) -> Note {
        let title = input.title.trim().to_string();
        let now = chrono::Utc::now().to_rfc3339();
        let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
        let folder_id = normalize_folder(conn, &input.subject_id, input.folder_id).unwrap();
        let existing = conn
            .query_row(
                "SELECT content, is_pinned, tags FROM notes WHERE id=?1",
                params![id],
                |row| {
                    Ok((
                        row.get::<_, String>("content")?,
                        row.get::<_, i64>("is_pinned")?,
                        row.get::<_, String>("tags")?,
                    ))
                },
            )
            .optional()
            .unwrap();
        if let Some((existing_content, existing_pinned, existing_tags)) = existing {
            let content = input.content.unwrap_or(existing_content);
            let pinned = input.is_pinned.map(|v| if v { 1 } else { 0 }).unwrap_or(existing_pinned);
            let tags = match input.tags {
                Some(list) => tags::sanitize_tags(list),
                None => tags::parse_tags(Some(existing_tags)),
            };
            conn.execute(
                "UPDATE notes SET title=?1, content=?2, folder_id=?3, is_pinned=?4, tags=?5, updated_at=?6 WHERE id=?7",
                params![title, content, folder_id, pinned, tags::tags_to_json(&tags), now, id],
            )
            .unwrap();
        } else {
            let content = input.content.unwrap_or_default();
            let pinned = if input.is_pinned.unwrap_or(false) { 1 } else { 0 };
            let tags = tags::sanitize_tags(input.tags.unwrap_or_default());
            conn.execute(
                "INSERT INTO notes (id,subject_id,folder_id,title,content,is_pinned,tags,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)",
                params![id, input.subject_id, folder_id, title, content, pinned, tags::tags_to_json(&tags), now, now],
            )
            .unwrap();
        }
        let mut stmt = conn.prepare("SELECT * FROM notes WHERE id=?1").unwrap();
        stmt.query_row(params![id], map_note).unwrap()
    }

    #[test]
    fn tags_are_sanitized_and_persisted() {
        let path = temp_db_path();
        let conn = open_db(&path);
        let note = save(
            &conn,
            NoteInput {
                id: None,
                subject_id: "subject-1".into(),
                folder_id: None,
                title: "Cell Biology".into(),
                content: Some("Membranes".into()),
                is_pinned: None,
                tags: Some(vec!["  Exams ".into(), "exams".into(), "".into(), "Revision".into()]),
            },
        );
        assert_eq!(note.tags, vec!["Exams", "Revision"]);
    }

    #[test]
    fn updating_metadata_does_not_wipe_note_content() {
        let path = temp_db_path();
        let conn = open_db(&path);
        let note = save(
            &conn,
            NoteInput {
                id: None,
                subject_id: "subject-1".into(),
                folder_id: None,
                title: "Osmosis".into(),
                content: Some("Water moves across a membrane.".into()),
                is_pinned: None,
                tags: None,
            },
        );
        let updated = save(
            &conn,
            NoteInput {
                id: Some(note.id.clone()),
                subject_id: "subject-1".into(),
                folder_id: None,
                title: "Osmosis".into(),
                content: None,
                is_pinned: Some(true),
                tags: None,
            },
        );
        assert!(updated.is_pinned);
        assert_eq!(updated.content, "Water moves across a membrane.");
    }

    #[test]
    fn deleting_a_folder_preserves_its_notes() {
        let path = temp_db_path();
        let conn = open_db(&path);
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO note_folders (id,subject_id,parent_id,name,created_at,updated_at) VALUES ('folder-1','subject-1',NULL,'Unit 1',?1,?1)",
            params![now],
        )
        .unwrap();
        let note = save(
            &conn,
            NoteInput {
                id: None,
                subject_id: "subject-1".into(),
                folder_id: Some("folder-1".into()),
                title: "Mitosis".into(),
                content: Some("Phases".into()),
                is_pinned: None,
                tags: None,
            },
        );
        assert_eq!(note.folder_id.as_deref(), Some("folder-1"));

        let tx = conn.unchecked_transaction().unwrap();
        tx.execute("UPDATE notes SET folder_id=NULL WHERE folder_id='folder-1'", [])
            .unwrap();
        tx.execute("DELETE FROM note_folders WHERE id='folder-1'", []).unwrap();
        tx.commit().unwrap();

        let mut stmt = conn.prepare("SELECT * FROM notes WHERE id=?1").unwrap();
        let preserved = stmt.query_row(params![note.id], map_note).unwrap();
        assert!(preserved.folder_id.is_none());
        assert_eq!(preserved.content, "Phases");
    }
}
