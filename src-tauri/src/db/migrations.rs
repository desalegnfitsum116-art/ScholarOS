use rusqlite::{params, Connection};
use crate::error::AppError;

struct Migration {
    version: i32,
    name: &'static str,
    sql: &'static str,
}

pub fn run(conn: &Connection) -> Result<(), AppError> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            applied_at TEXT NOT NULL
        );",
    )?;

    let migrations: Vec<Migration> = vec![Migration {
        version: 1,
        name: "initial_foundation",
        sql: r#"
CREATE TABLE IF NOT EXISTS subjects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'BookOpen',
    color TEXT NOT NULL DEFAULT '#4F46E5',
    description TEXT,
    teacher TEXT,
    academic_level TEXT,
    start_date TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    custom_tags TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    folder_id TEXT,
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    is_pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS note_folders (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    parent_id TEXT,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_id) REFERENCES note_folders(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    date_assigned TEXT,
    due_date TEXT,
    status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','in_progress','completed')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high')),
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS test_results (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    name TEXT NOT NULL,
    test_date TEXT,
    score REAL,
    max_score REAL,
    percentage REAL,
    grade TEXT,
    assessment_type TEXT,
    teacher_comments TEXT,
    personal_reflection TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS resources (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    resource_type TEXT NOT NULL DEFAULT 'other',
    url TEXT,
    personal_comments TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS teacher_feedback (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    teacher_name TEXT,
    date_received TEXT,
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    related_assignment_id TEXT,
    related_test_id TEXT,
    improvement_suggestions TEXT,
    personal_response TEXT,
    reviewed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS certificates (
    id TEXT PRIMARY KEY,
    subject_id TEXT,
    title TEXT NOT NULL,
    issuing_organization TEXT,
    date_received TEXT,
    description TEXT,
    achievement_category TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS revision_topics (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS academic_goals (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    target_date TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    progress REAL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS timetable_entries (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    class_name TEXT,
    teacher TEXT,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    location TEXT,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS calendar_events (
    id TEXT PRIMARY KEY,
    subject_id TEXT,
    title TEXT NOT NULL,
    description TEXT,
    event_type TEXT NOT NULL DEFAULT 'event',
    start_at TEXT NOT NULL,
    end_at TEXT,
    all_day INTEGER NOT NULL DEFAULT 0,
    source_type TEXT,
    source_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    relative_path TEXT NOT NULL,
    mime_type TEXT,
    size_bytes INTEGER,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tags (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS record_tags (
    id TEXT PRIMARY KEY,
    tag_id TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_logs (
    id TEXT PRIMARY KEY,
    subject_id TEXT,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    action TEXT NOT NULL,
    title TEXT NOT NULL,
    details TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_notes_subject ON notes(subject_id);
CREATE INDEX IF NOT EXISTS idx_assignments_subject ON assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_assignments_due ON assignments(due_date);
CREATE INDEX IF NOT EXISTS idx_test_results_subject ON test_results(subject_id);
CREATE INDEX IF NOT EXISTS idx_resources_subject ON resources(subject_id);
CREATE INDEX IF NOT EXISTS idx_feedback_subject ON teacher_feedback(subject_id);
CREATE INDEX IF NOT EXISTS idx_certificates_subject ON certificates(subject_id);
CREATE INDEX IF NOT EXISTS idx_goals_subject ON academic_goals(subject_id);
CREATE INDEX IF NOT EXISTS idx_timetable_subject ON timetable_entries(subject_id);
CREATE INDEX IF NOT EXISTS idx_attachments_entity ON attachments(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_activity_subject ON activity_logs(subject_id);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at);
"#,
    },
    Migration {
        version: 2,
        name: "customizable_subject_workspaces",
        sql: r#"
CREATE TABLE IF NOT EXISTS workspace_layouts (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL UNIQUE,
    layout_name TEXT NOT NULL DEFAULT 'Default',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS workspace_blocks (
    id TEXT PRIMARY KEY,
    workspace_layout_id TEXT NOT NULL,
    block_type TEXT NOT NULL,
    block_position INTEGER NOT NULL,
    block_size TEXT NOT NULL DEFAULT 'medium' CHECK (block_size IN ('small','medium','large')),
    is_visible INTEGER NOT NULL DEFAULT 1,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    configuration TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (workspace_layout_id) REFERENCES workspace_layouts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_workspace_layouts_subject ON workspace_layouts(subject_id);
CREATE INDEX IF NOT EXISTS idx_workspace_blocks_layout ON workspace_blocks(workspace_layout_id, block_position);
"#,
    },
    Migration {
        version: 3,
        name: "customizable_dashboard",
        sql: r#"
CREATE TABLE IF NOT EXISTS dashboard_layouts (
    id TEXT PRIMARY KEY,
    layout_name TEXT NOT NULL DEFAULT 'Default',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dashboard_widgets (
    id TEXT PRIMARY KEY,
    dashboard_layout_id TEXT NOT NULL,
    widget_type TEXT NOT NULL,
    widget_position INTEGER NOT NULL,
    widget_size TEXT NOT NULL DEFAULT 'medium' CHECK (widget_size IN ('small','medium','large')),
    is_visible INTEGER NOT NULL DEFAULT 1,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    configuration TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (dashboard_layout_id) REFERENCES dashboard_layouts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_dashboard_widgets_layout ON dashboard_widgets(dashboard_layout_id, widget_position);
"#,
    },
    Migration {
        version: 4,
        name: "subject_groups_and_organization",
        sql: r#"
CREATE TABLE IF NOT EXISTS subject_groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subject_groups_position ON subject_groups(position);

ALTER TABLE subjects ADD COLUMN group_id TEXT REFERENCES subject_groups(id) ON DELETE SET NULL;
ALTER TABLE subjects ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE subjects ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE subjects ADD COLUMN last_opened_at TEXT;

CREATE INDEX IF NOT EXISTS idx_subjects_group ON subjects(group_id);
CREATE INDEX IF NOT EXISTS idx_subjects_sort ON subjects(sort_order);
CREATE INDEX IF NOT EXISTS idx_subjects_last_opened ON subjects(last_opened_at);

-- Give existing subjects a stable manual order that matches their created order.
UPDATE subjects SET sort_order = rowid;
"#,
    },
    Migration {
        version: 5,
        name: "academic_record_enhancements",
        sql: r#"
-- Enhancements only: every column is additive and nullable/defaulted so that
-- existing academic records are preserved exactly as they were.
ALTER TABLE notes ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
ALTER TABLE resources ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
ALTER TABLE revision_topics ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 0;
ALTER TABLE revision_topics ADD COLUMN checklist TEXT NOT NULL DEFAULT '[]';
ALTER TABLE academic_goals ADD COLUMN category TEXT;
ALTER TABLE teacher_feedback ADD COLUMN category TEXT;
ALTER TABLE test_results ADD COLUMN grading_scale TEXT;

CREATE INDEX IF NOT EXISTS idx_notes_folder ON notes(folder_id);
CREATE INDEX IF NOT EXISTS idx_resources_type ON resources(resource_type);
CREATE INDEX IF NOT EXISTS idx_revision_pinned ON revision_topics(is_pinned);
CREATE INDEX IF NOT EXISTS idx_goals_category ON academic_goals(category);
CREATE INDEX IF NOT EXISTS idx_feedback_category ON teacher_feedback(category);
"#,
    }];

    for m in migrations {
        let applied: Option<i32> = conn
            .query_row("SELECT version FROM schema_migrations WHERE version = ?1", params![m.version], |r| r.get(0))
            .ok();
        if applied.is_some() {
            continue;
        }
        let tx = conn.unchecked_transaction()?;
        tx.execute_batch(m.sql)?;
        tx.execute(
            "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?1, ?2, ?3)",
            params![m.version, m.name, chrono::Utc::now().to_rfc3339()],
        )?;
        tx.commit()?;
    }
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
            "scholaros-migration-test-{}-{id}",
            std::process::id()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir.join("migration-test.db")
    }

    /// The v1.0.0 schema for every table touched by migrations 2-5. Migrations
    /// must upgrade this database in place without touching the rows it holds.
    const V1_SCHEMA: &str = r#"
CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL);
INSERT INTO schema_migrations VALUES (1, 'initial_foundation', '2025-01-01T00:00:00Z');

CREATE TABLE subjects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'BookOpen',
    color TEXT NOT NULL DEFAULT '#4F46E5',
    description TEXT,
    teacher TEXT,
    academic_level TEXT,
    start_date TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    custom_tags TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE notes (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    folder_id TEXT,
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    is_pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE resources (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    resource_type TEXT NOT NULL DEFAULT 'other',
    url TEXT,
    personal_comments TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE revision_topics (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE academic_goals (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    target_date TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    progress REAL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE teacher_feedback (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    teacher_name TEXT,
    date_received TEXT,
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    related_assignment_id TEXT,
    related_test_id TEXT,
    improvement_suggestions TEXT,
    personal_response TEXT,
    reviewed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE test_results (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    name TEXT NOT NULL,
    test_date TEXT,
    score REAL,
    max_score REAL,
    percentage REAL,
    grade TEXT,
    assessment_type TEXT,
    teacher_comments TEXT,
    personal_reflection TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
"#;

    fn seed_v1_records(conn: &Connection) {
        let now = "2025-01-01T00:00:00Z";
        conn.execute(
            "INSERT INTO subjects (id,name,icon,color,status,created_at,updated_at)
             VALUES ('subject-1','Biology','Microscope','#059669','active',?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO notes (id,subject_id,title,content,is_pinned,created_at,updated_at)
             VALUES ('note-1','subject-1','Osmosis','Water moves across a membrane.',1,?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO resources (id,subject_id,title,resource_type,url,created_at,updated_at)
             VALUES ('resource-1','subject-1','Cell diagram','link','https://example.com',?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO revision_topics (id,subject_id,title,completed,created_at,updated_at)
             VALUES ('topic-1','subject-1','Mitosis','0',?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO academic_goals (id,subject_id,title,progress,created_at,updated_at)
             VALUES ('goal-1','subject-1','Reach 90%','40',?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO teacher_feedback (id,subject_id,teacher_name,title,content,reviewed,created_at,updated_at)
             VALUES ('feedback-1','subject-1','Ms. Carter','Lab report','Good structure.',0,?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO test_results (id,subject_id,name,score,max_score,percentage,created_at,updated_at)
             VALUES ('test-1','subject-1','Cells quiz','18','20','90',?1,?1)",
            params![now],
        )
        .unwrap();
    }

    fn count(conn: &Connection, table: &str) -> i64 {
        conn.query_row(&format!("SELECT COUNT(*) FROM {table}"), [], |row| row.get(0)).unwrap()
    }

    #[test]
    fn upgrading_a_v1_database_preserves_every_existing_record() {
        let path = temp_db_path();
        let conn = Connection::open(&path).unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        conn.execute_batch(V1_SCHEMA).unwrap();
        seed_v1_records(&conn);

        run(&conn).unwrap();

        // Original record content must be untouched.
        let note = conn
            .query_row("SELECT title, content, is_pinned FROM notes WHERE id='note-1'", [], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, i64>(2)?,
                ))
            })
            .unwrap();
        assert_eq!(note.0, "Osmosis");
        assert_eq!(note.1, "Water moves across a membrane.");
        assert_eq!(note.2, 1);

        // New columns must be present with safe defaults.
        let tags: String = conn.query_row("SELECT tags FROM notes WHERE id='note-1'", [], |r| r.get(0)).unwrap();
        assert_eq!(tags, "[]");
        let pinned: i64 = conn.query_row("SELECT is_pinned FROM revision_topics WHERE id='topic-1'", [], |r| r.get(0)).unwrap();
        assert_eq!(pinned, 0);
        let category: Option<String> = conn.query_row("SELECT category FROM academic_goals WHERE id='goal-1'", [], |r| r.get(0)).unwrap();
        assert!(category.is_none());
        let scale: Option<String> = conn.query_row("SELECT grading_scale FROM test_results WHERE id='test-1'", [], |r| r.get(0)).unwrap();
        assert!(scale.is_none());

        let subject = conn
            .query_row("SELECT group_id, is_favorite, sort_order, last_opened_at FROM subjects WHERE id='subject-1'", [], |row| {
                Ok((
                    row.get::<_, Option<String>>(0)?,
                    row.get::<_, i64>(1)?,
                    row.get::<_, i64>(2)?,
                    row.get::<_, Option<String>>(3)?,
                ))
            })
            .unwrap();
        assert!(subject.0.is_none());
        assert_eq!(subject.1, 0);
        assert!(subject.2 >= 1, "existing subjects keep a stable manual order");
        assert!(subject.3.is_none());

        // Every seeded record is still counted, and no duplicates were introduced.
        for (table, expected) in [
            ("subjects", 1),
            ("notes", 1),
            ("resources", 1),
            ("revision_topics", 1),
            ("academic_goals", 1),
            ("teacher_feedback", 1),
            ("test_results", 1),
        ] {
            assert_eq!(count(&conn, table), expected, "{table} row count changed during upgrade");
        }

        // The v1.1.0 tables now exist and are empty (layouts are created lazily).
        for table in [
            "workspace_layouts",
            "workspace_blocks",
            "dashboard_layouts",
            "dashboard_widgets",
            "subject_groups",
        ] {
            assert_eq!(count(&conn, table), 0, "{table} should be empty after upgrade");
        }

        let applied: i64 = count(&conn, "schema_migrations");
        assert_eq!(applied, 5);
    }

    #[test]
    fn rerunning_migrations_is_idempotent_and_keeps_custom_layouts() {
        let path = temp_db_path();
        let conn = Connection::open(&path).unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        run(&conn).unwrap();

        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO subjects (id,name,icon,color,status,created_at,updated_at)
             VALUES ('subject-1','Biology','BookOpen','#4F46E5','active',?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO workspace_layouts (id,subject_id,layout_name,created_at,updated_at)
             VALUES ('layout-1','subject-1','Default',?1,?1)",
            params![now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO workspace_blocks (id,workspace_layout_id,block_type,block_position,block_size,is_visible,is_pinned,configuration,created_at,updated_at)
             VALUES ('block-1','layout-1','notes',0,'large',1,1,'{\"count\":7}',?1,?1)",
            params![now],
        )
        .unwrap();

        // A second launch must not re-apply or rewrite anything.
        run(&conn).unwrap();

        let applied: i64 = count(&conn, "schema_migrations");
        assert_eq!(applied, 5);
        let layout = conn
            .query_row(
                "SELECT block_type, block_size, is_pinned, configuration FROM workspace_blocks WHERE id='block-1'",
                [],
                |row| Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, i64>(2)?,
                    row.get::<_, String>(3)?,
                )),
            )
            .unwrap();
        assert_eq!(layout.0, "notes");
        assert_eq!(layout.1, "large");
        assert_eq!(layout.2, 1);
        assert_eq!(layout.3, "{\"count\":7}");
        assert_eq!(count(&conn, "workspace_layouts"), 1);
    }
}
