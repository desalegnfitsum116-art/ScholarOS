use std::collections::{HashMap, HashSet};
use rusqlite::{params, Connection, OptionalExtension};
use tauri::State;
use uuid::Uuid;
use crate::{
    db::connection::DbState,
    error::AppError,
    models::workspace::{WorkspaceBlock, WorkspaceBlockInput, WorkspaceLayout},
};

const ALLOWED_BLOCK_TYPES: &[&str] = &[
    "overview",
    "notes",
    "test_results",
    "assignments",
    "resources",
    "feedback",
    "certificates",
    "revision",
    "goals",
    "recent_activity",
    "custom_text",
    "checklist",
    "important_links",
    "pinned_notes",
    "upcoming_deadlines",
    "performance_summary",
    "custom_information",
];

const ALLOWED_BLOCK_SIZES: &[&str] = &["small", "medium", "large"];

const DEFAULT_BLOCKS: &[(&str, &str)] = &[
    ("overview", "large"),
    ("upcoming_deadlines", "medium"),
    ("performance_summary", "medium"),
    ("notes", "medium"),
    ("assignments", "medium"),
    ("test_results", "medium"),
    ("resources", "medium"),
    ("revision", "medium"),
    ("goals", "medium"),
    ("feedback", "medium"),
    ("certificates", "medium"),
    ("recent_activity", "large"),
];

struct NormalizedBlock {
    id: Option<String>,
    block_type: String,
    block_size: String,
    is_visible: bool,
    is_pinned: bool,
    configuration: String,
}

fn normalize_blocks(blocks: &[WorkspaceBlockInput]) -> Result<Vec<NormalizedBlock>, AppError> {
    if blocks.len() > 100 {
        return Err(AppError::new("A workspace cannot contain more than 100 blocks"));
    }

    let mut seen_ids = HashSet::new();
    let mut normalized = Vec::with_capacity(blocks.len());

    for block in blocks {
        if !ALLOWED_BLOCK_TYPES.contains(&block.block_type.as_str()) {
            return Err(AppError::new(format!("Unsupported workspace block type: {}", block.block_type)));
        }

        let id = match block.id.as_deref().map(str::trim) {
            Some("") => return Err(AppError::new("Workspace block ids cannot be empty")),
            Some(value) => {
                if !seen_ids.insert(value.to_string()) {
                    return Err(AppError::new("Workspace block ids must be unique"));
                }
                Some(value.to_string())
            }
            None => None,
        };

        let block_size = block.block_size.as_deref().unwrap_or("medium");
        if !ALLOWED_BLOCK_SIZES.contains(&block_size) {
            return Err(AppError::new(format!("Unsupported workspace block size: {block_size}")));
        }

        let configuration = match block.configuration.as_deref() {
            Some(value) if !value.trim().is_empty() => value.to_string(),
            _ => "{}".to_string(),
        };
        if configuration.len() > 250_000 {
            return Err(AppError::new("Workspace block configuration is too large"));
        }
        if serde_json::from_str::<serde_json::Value>(&configuration).is_err() {
            return Err(AppError::new("Workspace block configuration must be valid JSON"));
        }

        normalized.push(NormalizedBlock {
            id,
            block_type: block.block_type.clone(),
            block_size: block_size.to_string(),
            is_visible: block.is_visible.unwrap_or(true),
            is_pinned: block.is_pinned.unwrap_or(false),
            configuration,
        });
    }

    Ok(normalized)
}

fn map_block(row: &rusqlite::Row<'_>) -> rusqlite::Result<WorkspaceBlock> {
    Ok(WorkspaceBlock {
        id: row.get("id")?,
        workspace_layout_id: row.get("workspace_layout_id")?,
        block_type: row.get("block_type")?,
        block_position: row.get("block_position")?,
        block_size: row.get("block_size")?,
        is_visible: row.get::<_, i64>("is_visible")? != 0,
        is_pinned: row.get::<_, i64>("is_pinned")? != 0,
        configuration: row.get("configuration")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

fn load_layout(conn: &Connection, layout_id: &str) -> Result<WorkspaceLayout, AppError> {
    let mut layout = conn.query_row(
        "SELECT * FROM workspace_layouts WHERE id = ?1",
        params![layout_id],
        |row| {
            Ok(WorkspaceLayout {
                id: row.get("id")?,
                subject_id: row.get("subject_id")?,
                layout_name: row.get("layout_name")?,
                created_at: row.get("created_at")?,
                updated_at: row.get("updated_at")?,
                blocks: Vec::new(),
            })
        },
    )?;

    let mut stmt = conn.prepare(
        "SELECT * FROM workspace_blocks WHERE workspace_layout_id = ?1 ORDER BY block_position ASC, created_at ASC",
    )?;
    let rows = stmt.query_map(params![layout_id], map_block)?;
    layout.blocks = rows.collect::<Result<Vec<_>, _>>()?;
    Ok(layout)
}

fn ensure_layout(conn: &Connection, subject_id: &str) -> Result<WorkspaceLayout, AppError> {
    let subject_exists: Option<String> = conn
        .query_row("SELECT id FROM subjects WHERE id = ?1", params![subject_id], |row| row.get(0))
        .optional()?;
    if subject_exists.is_none() {
        return Err(AppError::new("Subject not found"));
    }

    let existing_layout_id: Option<String> = conn
        .query_row(
            "SELECT id FROM workspace_layouts WHERE subject_id = ?1",
            params![subject_id],
            |row| row.get(0),
        )
        .optional()?;

    if let Some(layout_id) = existing_layout_id {
        return load_layout(conn, &layout_id);
    }

    let now = chrono::Utc::now().to_rfc3339();
    let layout_id = Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO workspace_layouts (id, subject_id, layout_name, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![layout_id, subject_id, "Default", now, now],
    )?;

    for (position, (block_type, block_size)) in DEFAULT_BLOCKS.iter().enumerate() {
        conn.execute(
            "INSERT INTO workspace_blocks
                (id, workspace_layout_id, block_type, block_position, block_size, is_visible, is_pinned, configuration, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                Uuid::new_v4().to_string(),
                layout_id,
                block_type,
                position as i32,
                block_size,
                1,
                0,
                "{}",
                now,
                now
            ],
        )?;
    }

    load_layout(conn, &layout_id)
}

#[tauri::command]
pub fn get_workspace_layout(state: State<'_, DbState>, subject_id: String) -> Result<WorkspaceLayout, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    ensure_layout(&conn, &subject_id)
}

fn save_layout(conn: &Connection, subject_id: &str, blocks: &[WorkspaceBlockInput]) -> Result<WorkspaceLayout, AppError> {
    let normalized = normalize_blocks(blocks)?;
    let now = chrono::Utc::now().to_rfc3339();
    let tx = conn.unchecked_transaction()?;
    let layout = ensure_layout(&tx, subject_id)?;

    let mut existing_created_at = HashMap::new();
    {
        let mut stmt = tx.prepare("SELECT id, created_at FROM workspace_blocks WHERE workspace_layout_id = ?1")?;
        let rows = stmt.query_map(params![layout.id], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })?;
        for row in rows {
            let (id, created_at) = row?;
            existing_created_at.insert(id, created_at);
        }
    }

    tx.execute(
        "DELETE FROM workspace_blocks WHERE workspace_layout_id = ?1",
        params![layout.id],
    )?;

    for (position, block) in normalized.iter().enumerate() {
        let id = block.id.clone().unwrap_or_else(|| Uuid::new_v4().to_string());
        let created_at = existing_created_at.get(&id).cloned().unwrap_or_else(|| now.clone());
        tx.execute(
            "INSERT INTO workspace_blocks
                (id, workspace_layout_id, block_type, block_position, block_size, is_visible, is_pinned, configuration, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                id,
                layout.id,
                block.block_type,
                position as i32,
                block.block_size,
                if block.is_visible { 1 } else { 0 },
                if block.is_pinned { 1 } else { 0 },
                block.configuration,
                created_at,
                now
            ],
        )?;
    }

    tx.execute(
        "UPDATE workspace_layouts SET updated_at = ?1 WHERE id = ?2",
        params![now, layout.id],
    )?;

    let updated = load_layout(&tx, &layout.id)?;
    tx.commit()?;
    Ok(updated)
}

#[tauri::command]
pub fn save_workspace_layout(
    state: State<'_, DbState>,
    subject_id: String,
    blocks: Vec<WorkspaceBlockInput>,
) -> Result<WorkspaceLayout, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    save_layout(&conn, &subject_id, &blocks)
}

fn reset_layout(conn: &Connection, subject_id: &str) -> Result<WorkspaceLayout, AppError> {
    let tx = conn.unchecked_transaction()?;
    tx.execute(
        "DELETE FROM workspace_layouts WHERE subject_id = ?1",
        params![subject_id],
    )?;
    let layout = ensure_layout(&tx, subject_id)?;
    tx.commit()?;
    Ok(layout)
}

#[tauri::command]
pub fn reset_workspace_layout(state: State<'_, DbState>, subject_id: String) -> Result<WorkspaceLayout, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    reset_layout(&conn, &subject_id)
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
            "scholaros-workspace-test-{}-{id}",
            std::process::id()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir.join("workspace-test.db")
    }

    fn open_db(path: &std::path::Path) -> Connection {
        let conn = Connection::open(path).unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        crate::db::migrations::run(&conn).unwrap();
        conn
    }

    fn insert_subject(conn: &Connection, id: &str) {
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO subjects (id, name, icon, color, status, created_at, updated_at)
             VALUES (?1, ?2, 'BookOpen', '#4F46E5', 'active', ?3, ?3)",
            params![id, format!("Subject {id}"), now],
        )
        .unwrap();
    }

    fn inputs_from(blocks: &[WorkspaceBlock]) -> Vec<WorkspaceBlockInput> {
        blocks
            .iter()
            .map(|block| WorkspaceBlockInput {
                id: Some(block.id.clone()),
                block_type: block.block_type.clone(),
                block_size: Some(block.block_size.clone()),
                is_visible: Some(block.is_visible),
                is_pinned: Some(block.is_pinned),
                configuration: Some(block.configuration.clone()),
            })
            .collect()
    }

    fn default_types() -> Vec<&'static str> {
        DEFAULT_BLOCKS.iter().map(|(block_type, _)| *block_type).collect()
    }

    #[test]
    fn default_layout_is_created_with_all_default_blocks() {
        let path = temp_db_path();
        let conn = open_db(&path);
        insert_subject(&conn, "subject-a");

        let layout = ensure_layout(&conn, "subject-a").unwrap();

        assert_eq!(layout.subject_id, "subject-a");
        assert_eq!(layout.blocks.len(), DEFAULT_BLOCKS.len());
        assert_eq!(
            layout.blocks.iter().map(|block| block.block_type.as_str()).collect::<Vec<_>>(),
            default_types()
        );
        for (index, block) in layout.blocks.iter().enumerate() {
            assert_eq!(block.block_position, index as i32);
            assert!(block.is_visible);
            assert!(!block.is_pinned);
            assert!(!block.id.is_empty());
            assert_eq!(block.workspace_layout_id, layout.id);
            assert_eq!(block.configuration, "{}");
        }

        // Asking again must return the same layout instead of duplicating it.
        let again = ensure_layout(&conn, "subject-a").unwrap();
        assert_eq!(again.id, layout.id);
        assert_eq!(again.blocks.len(), DEFAULT_BLOCKS.len());
    }

    #[test]
    fn layouts_are_independent_per_subject() {
        let path = temp_db_path();
        let conn = open_db(&path);
        insert_subject(&conn, "subject-a");
        insert_subject(&conn, "subject-b");

        let layout_a = ensure_layout(&conn, "subject-a").unwrap();
        let layout_b = ensure_layout(&conn, "subject-b").unwrap();
        assert_ne!(layout_a.id, layout_b.id);

        let mut inputs = inputs_from(&layout_a.blocks);
        inputs.retain(|block| block.block_type != "notes");
        inputs.reverse();
        save_layout(&conn, "subject-a", &inputs).unwrap();

        let reloaded_a = ensure_layout(&conn, "subject-a").unwrap();
        let reloaded_b = ensure_layout(&conn, "subject-b").unwrap();

        assert_eq!(reloaded_a.blocks.len(), DEFAULT_BLOCKS.len() - 1);
        assert!(!reloaded_a.blocks.iter().any(|block| block.block_type == "notes"));
        assert_eq!(reloaded_b.blocks.len(), DEFAULT_BLOCKS.len());
        assert_eq!(
            reloaded_b.blocks.iter().map(|block| block.block_type.as_str()).collect::<Vec<_>>(),
            default_types()
        );
    }

    #[test]
    fn saved_layout_persists_after_reopening_the_database() {
        let path = temp_db_path();

        let saved = {
            let conn = open_db(&path);
            insert_subject(&conn, "subject-a");
            let layout = ensure_layout(&conn, "subject-a").unwrap();

            let mut inputs = inputs_from(&layout.blocks);
            // Pin and resize the notes block, hide feedback, and configure a custom block.
            for block in &mut inputs {
                match block.block_type.as_str() {
                    "notes" => {
                        block.is_pinned = Some(true);
                        block.block_size = Some("large".to_string());
                    }
                    "feedback" => block.is_visible = Some(false),
                    _ => {}
                }
            }
            // Pinning in the editor moves the block to the top.
            let notes_index = inputs.iter().position(|block| block.block_type == "notes").unwrap();
            let notes_input = inputs.remove(notes_index);
            inputs.insert(0, notes_input);
            inputs.push(WorkspaceBlockInput {
                id: None,
                block_type: "custom_text".to_string(),
                block_size: Some("small".to_string()),
                is_visible: Some(true),
                is_pinned: Some(false),
                configuration: Some(r#"{"title":"Revision plan","body":"Focus on chapter 4"}"#.to_string()),
            });
            save_layout(&conn, "subject-a", &inputs).unwrap()
        };

        let conn = open_db(&path);
        let reloaded = ensure_layout(&conn, "subject-a").unwrap();

        assert_eq!(reloaded.id, saved.id);
        assert_eq!(reloaded.blocks.len(), DEFAULT_BLOCKS.len() + 1);

        let notes = reloaded.blocks.iter().find(|block| block.block_type == "notes").unwrap();
        assert!(notes.is_pinned);
        assert_eq!(notes.block_size, "large");
        assert_eq!(notes.block_position, 0, "pinned notes should remain first after reload");

        let feedback = reloaded.blocks.iter().find(|block| block.block_type == "feedback").unwrap();
        assert!(!feedback.is_visible);

        let custom = reloaded.blocks.iter().find(|block| block.block_type == "custom_text").unwrap();
        assert_eq!(custom.block_size, "small");
        assert!(custom.configuration.contains("Revision plan"));

        // The generated id must be stable across the save/reload boundary.
        assert!(saved.blocks.iter().any(|block| block.id == custom.id));
    }

    #[test]
    fn reset_restores_the_default_layout() {
        let path = temp_db_path();
        let conn = open_db(&path);
        insert_subject(&conn, "subject-a");

        let layout = ensure_layout(&conn, "subject-a").unwrap();
        let mut inputs = inputs_from(&layout.blocks);
        inputs.retain(|block| block.block_type == "notes");
        inputs.push(WorkspaceBlockInput {
            id: None,
            block_type: "custom_information".to_string(),
            block_size: None,
            is_visible: Some(true),
            is_pinned: Some(true),
            configuration: Some(r#"{"title":"Exam board","fields":[]}"#.to_string()),
        });
        let custom = save_layout(&conn, "subject-a", &inputs).unwrap();
        assert_eq!(custom.blocks.len(), 2);

        let restored = reset_layout(&conn, "subject-a").unwrap();

        assert_eq!(restored.blocks.len(), DEFAULT_BLOCKS.len());
        assert_eq!(
            restored.blocks.iter().map(|block| block.block_type.as_str()).collect::<Vec<_>>(),
            default_types()
        );
        assert!(!restored.blocks.iter().any(|block| block.block_type == "custom_information"));
        assert!(restored.blocks.iter().all(|block| !block.is_pinned && block.configuration == "{}"));
    }

    #[test]
    fn rejects_unknown_block_types_and_invalid_configuration() {
        let path = temp_db_path();
        let conn = open_db(&path);
        insert_subject(&conn, "subject-a");
        ensure_layout(&conn, "subject-a").unwrap();

        let unknown = vec![WorkspaceBlockInput {
            id: None,
            block_type: "not_a_real_block".to_string(),
            block_size: None,
            is_visible: None,
            is_pinned: None,
            configuration: None,
        }];
        assert!(save_layout(&conn, "subject-a", &unknown).is_err());

        let invalid_json = vec![WorkspaceBlockInput {
            id: None,
            block_type: "notes".to_string(),
            block_size: None,
            is_visible: None,
            is_pinned: None,
            configuration: Some("{not valid json".to_string()),
        }];
        assert!(save_layout(&conn, "subject-a", &invalid_json).is_err());

        let invalid_size = vec![WorkspaceBlockInput {
            id: None,
            block_type: "notes".to_string(),
            block_size: Some("gigantic".to_string()),
            is_visible: None,
            is_pinned: None,
            configuration: None,
        }];
        assert!(save_layout(&conn, "subject-a", &invalid_size).is_err());
    }

    #[test]
    fn accepts_configuration_within_frontend_limits() {
        let path = temp_db_path();
        let conn = open_db(&path);
        insert_subject(&conn, "subject-a");
        ensure_layout(&conn, "subject-a").unwrap();

        let checklist_items: Vec<serde_json::Value> = (0..100)
            .map(|index| serde_json::json!({
                "id": format!("item-{index}"),
                "text": "x".repeat(500),
                "done": index % 2 == 0,
            }))
            .collect();
        let configuration = serde_json::json!({
            "title": "Large checklist",
            "items": checklist_items,
        })
        .to_string();
        assert!(configuration.len() > 20_000, "fixture should exceed the old limit");

        let inputs = vec![WorkspaceBlockInput {
            id: None,
            block_type: "checklist".to_string(),
            block_size: Some("medium".to_string()),
            is_visible: Some(true),
            is_pinned: Some(false),
            configuration: Some(configuration.clone()),
        }];

        let saved = save_layout(&conn, "subject-a", &inputs).unwrap();
        assert_eq!(saved.blocks.len(), 1);
        assert_eq!(saved.blocks[0].configuration, configuration);
    }

    #[test]
    fn rejects_layout_for_unknown_subject() {
        let path = temp_db_path();
        let conn = open_db(&path);
        assert!(ensure_layout(&conn, "missing-subject").is_err());
    }
}
