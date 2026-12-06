use std::collections::{HashMap, HashSet};
use rusqlite::{params, Connection, OptionalExtension};
use tauri::State;
use uuid::Uuid;
use crate::{
    db::connection::DbState,
    error::AppError,
    models::dashboard::{DashboardLayout, DashboardWidget, DashboardWidgetInput},
};

/// The dashboard is a singleton: one layout shared by the whole app.
const DASHBOARD_LAYOUT_ID: &str = "main-dashboard";

const ALLOWED_WIDGET_TYPES: &[&str] = &[
    "my_subjects",
    "upcoming_deadlines",
    "recent_activity",
    "academic_goals",
    "pinned_notes",
    "performance_overview",
    "quick_actions",
];

const ALLOWED_WIDGET_SIZES: &[&str] = &["small", "medium", "large"];

const DEFAULT_WIDGETS: &[(&str, &str)] = &[
    ("my_subjects", "large"),
    ("upcoming_deadlines", "medium"),
    ("performance_overview", "medium"),
    ("recent_activity", "large"),
    ("academic_goals", "medium"),
    ("pinned_notes", "medium"),
    ("quick_actions", "large"),
];

struct NormalizedWidget {
    id: Option<String>,
    widget_type: String,
    widget_size: String,
    is_visible: bool,
    is_pinned: bool,
    configuration: String,
}

fn normalize_widgets(widgets: &[DashboardWidgetInput]) -> Result<Vec<NormalizedWidget>, AppError> {
    if widgets.len() > 50 {
        return Err(AppError::new("The dashboard cannot contain more than 50 widgets"));
    }

    let mut seen_ids = HashSet::new();
    let mut normalized = Vec::with_capacity(widgets.len());

    for widget in widgets {
        if !ALLOWED_WIDGET_TYPES.contains(&widget.widget_type.as_str()) {
            return Err(AppError::new(format!("Unsupported dashboard widget type: {}", widget.widget_type)));
        }

        let id = match widget.id.as_deref().map(str::trim) {
            Some("") => return Err(AppError::new("Dashboard widget ids cannot be empty")),
            Some(value) => {
                if !seen_ids.insert(value.to_string()) {
                    return Err(AppError::new("Dashboard widget ids must be unique"));
                }
                Some(value.to_string())
            }
            None => None,
        };

        let widget_size = widget.widget_size.as_deref().unwrap_or("medium");
        if !ALLOWED_WIDGET_SIZES.contains(&widget_size) {
            return Err(AppError::new(format!("Unsupported dashboard widget size: {widget_size}")));
        }

        let configuration = match widget.configuration.as_deref() {
            Some(value) if !value.trim().is_empty() => value.to_string(),
            _ => "{}".to_string(),
        };
        if configuration.len() > 250_000 {
            return Err(AppError::new("Dashboard widget configuration is too large"));
        }
        if serde_json::from_str::<serde_json::Value>(&configuration).is_err() {
            return Err(AppError::new("Dashboard widget configuration must be valid JSON"));
        }

        normalized.push(NormalizedWidget {
            id,
            widget_type: widget.widget_type.clone(),
            widget_size: widget_size.to_string(),
            is_visible: widget.is_visible.unwrap_or(true),
            is_pinned: widget.is_pinned.unwrap_or(false),
            configuration,
        });
    }

    Ok(normalized)
}

fn map_widget(row: &rusqlite::Row<'_>) -> rusqlite::Result<DashboardWidget> {
    Ok(DashboardWidget {
        id: row.get("id")?,
        dashboard_layout_id: row.get("dashboard_layout_id")?,
        widget_type: row.get("widget_type")?,
        widget_position: row.get("widget_position")?,
        widget_size: row.get("widget_size")?,
        is_visible: row.get::<_, i64>("is_visible")? != 0,
        is_pinned: row.get::<_, i64>("is_pinned")? != 0,
        configuration: row.get("configuration")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

fn load_layout(conn: &Connection, layout_id: &str) -> Result<DashboardLayout, AppError> {
    let mut layout = conn.query_row(
        "SELECT * FROM dashboard_layouts WHERE id = ?1",
        params![layout_id],
        |row| {
            Ok(DashboardLayout {
                id: row.get("id")?,
                layout_name: row.get("layout_name")?,
                created_at: row.get("created_at")?,
                updated_at: row.get("updated_at")?,
                widgets: Vec::new(),
            })
        },
    )?;

    let mut stmt = conn.prepare(
        "SELECT * FROM dashboard_widgets WHERE dashboard_layout_id = ?1 ORDER BY widget_position ASC, created_at ASC",
    )?;
    let rows = stmt.query_map(params![layout_id], map_widget)?;
    layout.widgets = rows.collect::<Result<Vec<_>, _>>()?;
    Ok(layout)
}

fn ensure_layout(conn: &Connection) -> Result<DashboardLayout, AppError> {
    let existing_layout_id: Option<String> = conn
        .query_row(
            "SELECT id FROM dashboard_layouts ORDER BY created_at ASC LIMIT 1",
            [],
            |row| row.get(0),
        )
        .optional()?;

    if let Some(layout_id) = existing_layout_id {
        return load_layout(conn, &layout_id);
    }

    let now = chrono::Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO dashboard_layouts (id, layout_name, created_at, updated_at) VALUES (?1, ?2, ?3, ?4)",
        params![DASHBOARD_LAYOUT_ID, "Default", now, now],
    )?;

    for (position, (widget_type, widget_size)) in DEFAULT_WIDGETS.iter().enumerate() {
        conn.execute(
            "INSERT INTO dashboard_widgets
                (id, dashboard_layout_id, widget_type, widget_position, widget_size, is_visible, is_pinned, configuration, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                Uuid::new_v4().to_string(),
                DASHBOARD_LAYOUT_ID,
                widget_type,
                position as i32,
                widget_size,
                1,
                0,
                "{}",
                now,
                now
            ],
        )?;
    }

    load_layout(conn, DASHBOARD_LAYOUT_ID)
}

#[tauri::command]
pub fn get_dashboard_layout(state: State<'_, DbState>) -> Result<DashboardLayout, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    ensure_layout(&conn)
}

fn save_layout(conn: &Connection, widgets: &[DashboardWidgetInput]) -> Result<DashboardLayout, AppError> {
    let normalized = normalize_widgets(widgets)?;
    let now = chrono::Utc::now().to_rfc3339();
    let tx = conn.unchecked_transaction()?;
    let layout = ensure_layout(&tx)?;

    let mut existing_created_at = HashMap::new();
    {
        let mut stmt = tx.prepare("SELECT id, created_at FROM dashboard_widgets WHERE dashboard_layout_id = ?1")?;
        let rows = stmt.query_map(params![layout.id], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })?;
        for row in rows {
            let (id, created_at) = row?;
            existing_created_at.insert(id, created_at);
        }
    }

    tx.execute(
        "DELETE FROM dashboard_widgets WHERE dashboard_layout_id = ?1",
        params![layout.id],
    )?;

    for (position, widget) in normalized.iter().enumerate() {
        let id = widget.id.clone().unwrap_or_else(|| Uuid::new_v4().to_string());
        let created_at = existing_created_at.get(&id).cloned().unwrap_or_else(|| now.clone());
        tx.execute(
            "INSERT INTO dashboard_widgets
                (id, dashboard_layout_id, widget_type, widget_position, widget_size, is_visible, is_pinned, configuration, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                id,
                layout.id,
                widget.widget_type,
                position as i32,
                widget.widget_size,
                if widget.is_visible { 1 } else { 0 },
                if widget.is_pinned { 1 } else { 0 },
                widget.configuration,
                created_at,
                now
            ],
        )?;
    }

    tx.execute(
        "UPDATE dashboard_layouts SET updated_at = ?1 WHERE id = ?2",
        params![now, layout.id],
    )?;

    let updated = load_layout(&tx, &layout.id)?;
    tx.commit()?;
    Ok(updated)
}

#[tauri::command]
pub fn save_dashboard_layout(
    state: State<'_, DbState>,
    widgets: Vec<DashboardWidgetInput>,
) -> Result<DashboardLayout, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    save_layout(&conn, &widgets)
}

fn reset_layout(conn: &Connection) -> Result<DashboardLayout, AppError> {
    let tx = conn.unchecked_transaction()?;
    // Deleting the layout cascades to its widgets. The dashboard layout is
    // independent from subject workspace layouts, so this cannot affect them.
    tx.execute("DELETE FROM dashboard_layouts", [])?;
    let layout = ensure_layout(&tx)?;
    tx.commit()?;
    Ok(layout)
}

#[tauri::command]
pub fn reset_dashboard_layout(state: State<'_, DbState>) -> Result<DashboardLayout, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database"))?;
    reset_layout(&conn)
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
            "scholaros-dashboard-test-{}-{id}",
            std::process::id()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir.join("dashboard-test.db")
    }

    fn open_db(path: &std::path::Path) -> Connection {
        let conn = Connection::open(path).unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        crate::db::migrations::run(&conn).unwrap();
        conn
    }

    fn inputs_from(widgets: &[DashboardWidget]) -> Vec<DashboardWidgetInput> {
        widgets
            .iter()
            .map(|widget| DashboardWidgetInput {
                id: Some(widget.id.clone()),
                widget_type: widget.widget_type.clone(),
                widget_size: Some(widget.widget_size.clone()),
                is_visible: Some(widget.is_visible),
                is_pinned: Some(widget.is_pinned),
                configuration: Some(widget.configuration.clone()),
            })
            .collect()
    }

    fn default_types() -> Vec<&'static str> {
        DEFAULT_WIDGETS.iter().map(|(widget_type, _)| *widget_type).collect()
    }

    #[test]
    fn default_dashboard_is_created_with_all_default_widgets() {
        let path = temp_db_path();
        let conn = open_db(&path);

        let layout = ensure_layout(&conn).unwrap();

        assert_eq!(layout.layout_name, "Default");
        assert_eq!(layout.widgets.len(), DEFAULT_WIDGETS.len());
        assert_eq!(
            layout.widgets.iter().map(|widget| widget.widget_type.as_str()).collect::<Vec<_>>(),
            default_types()
        );
        for (index, widget) in layout.widgets.iter().enumerate() {
            assert_eq!(widget.widget_position, index as i32);
            assert!(widget.is_visible);
            assert!(!widget.is_pinned);
            assert!(!widget.id.is_empty());
            assert_eq!(widget.dashboard_layout_id, layout.id);
            assert_eq!(widget.configuration, "{}");
        }

        // Asking again must return the same layout instead of duplicating it.
        let again = ensure_layout(&conn).unwrap();
        assert_eq!(again.id, layout.id);
        assert_eq!(again.widgets.len(), DEFAULT_WIDGETS.len());
    }

    #[test]
    fn dashboard_is_a_singleton() {
        let path = temp_db_path();
        let conn = open_db(&path);

        let first = ensure_layout(&conn).unwrap();
        let second = ensure_layout(&conn).unwrap();
        assert_eq!(first.id, second.id);

        let layout_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM dashboard_layouts", [], |row| row.get(0))
            .unwrap();
        assert_eq!(layout_count, 1);
    }

    #[test]
    fn saved_dashboard_persists_after_reopening_the_database() {
        let path = temp_db_path();

        let saved = {
            let conn = open_db(&path);
            let layout = ensure_layout(&conn).unwrap();

            let mut inputs = inputs_from(&layout.widgets);
            for widget in &mut inputs {
                match widget.widget_type.as_str() {
                    "my_subjects" => {
                        widget.is_pinned = Some(true);
                        widget.widget_size = Some("medium".to_string());
                    }
                    "pinned_notes" => widget.is_visible = Some(false),
                    "quick_actions" => {
                        widget.configuration = Some(
                            r#"{"actions":["add_subject","create_note","add_test_result"]}"#.to_string(),
                        );
                    }
                    _ => {}
                }
            }
            let my_subjects_index = inputs
                .iter()
                .position(|widget| widget.widget_type == "my_subjects")
                .unwrap();
            let my_subjects = inputs.remove(my_subjects_index);
            inputs.insert(0, my_subjects);
            save_layout(&conn, &inputs).unwrap()
        };

        let conn = open_db(&path);
        let reloaded = ensure_layout(&conn).unwrap();

        assert_eq!(reloaded.id, saved.id);
        assert_eq!(reloaded.widgets.len(), DEFAULT_WIDGETS.len());

        let my_subjects = reloaded
            .widgets
            .iter()
            .find(|widget| widget.widget_type == "my_subjects")
            .unwrap();
        assert!(my_subjects.is_pinned);
        assert_eq!(my_subjects.widget_size, "medium");
        assert_eq!(my_subjects.widget_position, 0);

        let pinned_notes = reloaded
            .widgets
            .iter()
            .find(|widget| widget.widget_type == "pinned_notes")
            .unwrap();
        assert!(!pinned_notes.is_visible);

        let quick_actions = reloaded
            .widgets
            .iter()
            .find(|widget| widget.widget_type == "quick_actions")
            .unwrap();
        assert!(quick_actions.configuration.contains("create_note"));

        // The generated id must be stable across the save/reload boundary.
        assert!(saved.widgets.iter().any(|widget| widget.id == quick_actions.id));
    }

    #[test]
    fn reset_restores_the_default_dashboard() {
        let path = temp_db_path();
        let conn = open_db(&path);

        let layout = ensure_layout(&conn).unwrap();
        let mut inputs = inputs_from(&layout.widgets);
        inputs.retain(|widget| widget.widget_type == "my_subjects");
        inputs.push(DashboardWidgetInput {
            id: None,
            widget_type: "quick_actions".to_string(),
            widget_size: None,
            is_visible: Some(true),
            is_pinned: Some(true),
            configuration: Some(r#"{"actions":["add_subject"]}"#.to_string()),
        });
        let custom = save_layout(&conn, &inputs).unwrap();
        assert_eq!(custom.widgets.len(), 2);

        let restored = reset_layout(&conn).unwrap();

        assert_eq!(restored.widgets.len(), DEFAULT_WIDGETS.len());
        assert_eq!(
            restored.widgets.iter().map(|widget| widget.widget_type.as_str()).collect::<Vec<_>>(),
            default_types()
        );
        assert!(restored.widgets.iter().all(|widget| !widget.is_pinned && widget.configuration == "{}"));
    }

    #[test]
    fn rejects_unknown_widget_types_and_invalid_configuration() {
        let path = temp_db_path();
        let conn = open_db(&path);
        ensure_layout(&conn).unwrap();

        let unknown = vec![DashboardWidgetInput {
            id: None,
            widget_type: "not_a_real_widget".to_string(),
            widget_size: None,
            is_visible: None,
            is_pinned: None,
            configuration: None,
        }];
        assert!(save_layout(&conn, &unknown).is_err());

        let invalid_json = vec![DashboardWidgetInput {
            id: None,
            widget_type: "my_subjects".to_string(),
            widget_size: None,
            is_visible: None,
            is_pinned: None,
            configuration: Some("{not valid json".to_string()),
        }];
        assert!(save_layout(&conn, &invalid_json).is_err());

        let invalid_size = vec![DashboardWidgetInput {
            id: None,
            widget_type: "my_subjects".to_string(),
            widget_size: Some("gigantic".to_string()),
            is_visible: None,
            is_pinned: None,
            configuration: None,
        }];
        assert!(save_layout(&conn, &invalid_size).is_err());
    }

    #[test]
    fn dashboard_layout_does_not_touch_workspace_layouts() {
        let path = temp_db_path();
        let conn = open_db(&path);
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO subjects (id, name, icon, color, status, created_at, updated_at)
             VALUES ('subject-a', 'Subject A', 'BookOpen', '#4F46E5', 'active', ?1, ?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO workspace_layouts (id, subject_id, layout_name, created_at, updated_at)
             VALUES ('workspace-a', 'subject-a', 'Default', ?1, ?1)",
            params![now],
        )
        .unwrap();

        ensure_layout(&conn).unwrap();
        reset_layout(&conn).unwrap();

        let remaining: i64 = conn
            .query_row("SELECT COUNT(*) FROM workspace_layouts", [], |row| row.get(0))
            .unwrap();
        assert_eq!(remaining, 1);
    }
}
