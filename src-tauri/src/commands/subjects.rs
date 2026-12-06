use std::collections::HashSet;

use rusqlite::{params, Connection, OptionalExtension};
use tauri::State;
use uuid::Uuid;

use crate::{
    commands::attachments::cleanup_entity_attachments_bulk,
    db::connection::DbState,
    error::AppError,
    models::subject::{
        CreateSubjectGroupInput, CreateSubjectInput, Subject, SubjectGroup, UpdateSubjectGroupInput,
        UpdateSubjectInput,
    },
};

fn map_subject(row: &rusqlite::Row<'_>) -> rusqlite::Result<Subject> {
    Ok(Subject {
        id: row.get("id")?,
        name: row.get("name")?,
        icon: row.get("icon")?,
        color: row.get("color")?,
        description: row.get("description")?,
        teacher: row.get("teacher")?,
        academic_level: row.get("academic_level")?,
        start_date: row.get("start_date")?,
        status: row.get("status")?,
        custom_tags: row.get("custom_tags")?,
        group_id: row.get("group_id")?,
        is_favorite: row.get::<_, i64>("is_favorite")? != 0,
        sort_order: row.get("sort_order")?,
        last_opened_at: row.get("last_opened_at")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

fn map_group(row: &rusqlite::Row<'_>) -> rusqlite::Result<SubjectGroup> {
    Ok(SubjectGroup {
        id: row.get("id")?,
        name: row.get("name")?,
        color: row.get("color")?,
        position: row.get("position")?,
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

fn load_subjects(conn: &Connection, include_archived: bool) -> Result<Vec<Subject>, AppError> {
    let sql = if include_archived {
        "SELECT * FROM subjects ORDER BY sort_order ASC, created_at ASC"
    } else {
        "SELECT * FROM subjects WHERE status = 'active' ORDER BY sort_order ASC, created_at ASC"
    };
    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map([], map_subject)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

fn find_subject(conn: &Connection, id: &str) -> Result<Option<Subject>, AppError> {
    let mut stmt = conn.prepare("SELECT * FROM subjects WHERE id = ?1")?;
    let mut rows = stmt.query(params![id])?;
    if let Some(row) = rows.next()? {
        return Ok(Some(map_subject(row)?));
    }
    Ok(None)
}

fn require_subject(conn: &Connection, id: &str) -> Result<Subject, AppError> {
    find_subject(conn, id)?.ok_or_else(|| AppError::new("Subject not found"))
}

fn load_groups(conn: &Connection) -> Result<Vec<SubjectGroup>, AppError> {
    let mut stmt = conn.prepare("SELECT * FROM subject_groups ORDER BY position ASC, created_at ASC")?;
    let rows = stmt.query_map([], map_group)?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

fn next_group_position(conn: &Connection) -> Result<i64, AppError> {
    let max: Option<i64> = conn
        .query_row("SELECT MAX(position) FROM subject_groups", [], |row| row.get(0))
        .optional()?
        .flatten();
    Ok(max.map(|value| value + 1).unwrap_or(0))
}

fn next_subject_sort_order(conn: &Connection) -> Result<i64, AppError> {
    let max: Option<i64> = conn
        .query_row("SELECT MAX(sort_order) FROM subjects", [], |row| row.get(0))
        .optional()?
        .flatten();
    Ok(max.map(|value| value + 1).unwrap_or(0))
}

fn ensure_group_exists(conn: &Connection, group_id: &str) -> Result<(), AppError> {
    let exists: Option<String> = conn
        .query_row("SELECT id FROM subject_groups WHERE id = ?1", params![group_id], |row| row.get(0))
        .optional()?;
    if exists.is_none() {
        return Err(AppError::new("Subject group not found"));
    }
    Ok(())
}

fn create_subject_inner(conn: &Connection, input: CreateSubjectInput) -> Result<Subject, AppError> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::new("Subject name is required"));
    }

    let group_id = clean_optional(input.group_id);
    if let Some(group_id) = group_id.as_deref() {
        ensure_group_exists(conn, group_id)?;
    }

    let now = chrono::Utc::now().to_rfc3339();
    let subject = Subject {
        id: Uuid::new_v4().to_string(),
        name: name.to_string(),
        icon: input.icon.filter(|value| !value.trim().is_empty()).unwrap_or_else(|| "BookOpen".to_string()),
        color: input.color.filter(|value| !value.trim().is_empty()).unwrap_or_else(|| "#4F46E5".to_string()),
        description: clean_optional(input.description),
        teacher: clean_optional(input.teacher),
        academic_level: clean_optional(input.academic_level),
        start_date: clean_optional(input.start_date),
        status: "active".to_string(),
        custom_tags: clean_optional(input.custom_tags),
        group_id,
        is_favorite: false,
        sort_order: next_subject_sort_order(conn)?,
        last_opened_at: None,
        created_at: now.clone(),
        updated_at: now,
    };

    conn.execute(
        "INSERT INTO subjects
            (id,name,icon,color,description,teacher,academic_level,start_date,status,custom_tags,group_id,is_favorite,sort_order,last_opened_at,created_at,updated_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16)",
        params![
            subject.id,
            subject.name,
            subject.icon,
            subject.color,
            subject.description,
            subject.teacher,
            subject.academic_level,
            subject.start_date,
            subject.status,
            subject.custom_tags,
            subject.group_id,
            if subject.is_favorite { 1 } else { 0 },
            subject.sort_order,
            subject.last_opened_at,
            subject.created_at,
            subject.updated_at
        ],
    )?;

    Ok(subject)
}

fn update_subject_inner(conn: &Connection, input: UpdateSubjectInput) -> Result<Subject, AppError> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::new("Subject name is required"));
    }
    let status = input.status.unwrap_or_else(|| "active".to_string());
    if status != "active" && status != "archived" {
        return Err(AppError::new("Invalid subject status"));
    }
    require_subject(conn, &input.id)?;
    let now = chrono::Utc::now().to_rfc3339();
    conn.execute(
        "UPDATE subjects SET name=?1, icon=?2, color=?3, description=?4, teacher=?5, academic_level=?6, start_date=?7, status=?8, custom_tags=?9, updated_at=?10 WHERE id=?11",
        params![
            name,
            input.icon.filter(|value| !value.trim().is_empty()).unwrap_or_else(|| "BookOpen".to_string()),
            input.color.filter(|value| !value.trim().is_empty()).unwrap_or_else(|| "#4F46E5".to_string()),
            clean_optional(input.description),
            clean_optional(input.teacher),
            clean_optional(input.academic_level),
            clean_optional(input.start_date),
            status,
            clean_optional(input.custom_tags),
            now,
            input.id
        ],
    )?;
    require_subject(conn, &input.id)
}

fn create_group_inner(conn: &Connection, input: CreateSubjectGroupInput) -> Result<SubjectGroup, AppError> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::new("Group name is required"));
    }
    let now = chrono::Utc::now().to_rfc3339();
    let group = SubjectGroup {
        id: Uuid::new_v4().to_string(),
        name: name.to_string(),
        color: clean_optional(input.color),
        position: next_group_position(conn)?,
        created_at: now.clone(),
        updated_at: now,
    };
    conn.execute(
        "INSERT INTO subject_groups (id,name,color,position,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6)",
        params![group.id, group.name, group.color, group.position, group.created_at, group.updated_at],
    )?;
    Ok(group)
}

fn update_group_inner(conn: &Connection, input: UpdateSubjectGroupInput) -> Result<SubjectGroup, AppError> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::new("Group name is required"));
    }
    let affected = conn.execute(
        "UPDATE subject_groups SET name=?1, color=?2, updated_at=?3 WHERE id=?4",
        params![name, clean_optional(input.color), chrono::Utc::now().to_rfc3339(), input.id],
    )?;
    if affected == 0 {
        return Err(AppError::new("Subject group not found"));
    }
    let mut stmt = conn.prepare("SELECT * FROM subject_groups WHERE id = ?1")?;
    let group = stmt.query_row(params![input.id], map_group)?;
    Ok(group)
}

fn delete_group_inner(conn: &Connection, id: &str) -> Result<(), AppError> {
    let tx = conn.unchecked_transaction()?;
    // Deleting a group must never delete its subjects: they become ungrouped.
    tx.execute("UPDATE subjects SET group_id = NULL WHERE group_id = ?1", params![id])?;
    let affected = tx.execute("DELETE FROM subject_groups WHERE id = ?1", params![id])?;
    if affected == 0 {
        tx.rollback()?;
        return Err(AppError::new("Subject group not found"));
    }
    tx.commit()?;
    Ok(())
}

fn reorder_groups_inner(conn: &Connection, group_ids: &[String]) -> Result<Vec<SubjectGroup>, AppError> {
    let existing = load_groups(conn)?;
    let existing_ids: HashSet<&str> = existing.iter().map(|group| group.id.as_str()).collect();
    let mut seen = HashSet::new();
    for id in group_ids {
        if !existing_ids.contains(id.as_str()) {
            return Err(AppError::new("Cannot reorder an unknown subject group"));
        }
        if !seen.insert(id.as_str()) {
            return Err(AppError::new("Subject group order contains duplicates"));
        }
    }

    let now = chrono::Utc::now().to_rfc3339();
    let tx = conn.unchecked_transaction()?;
    for (position, id) in group_ids.iter().enumerate() {
        tx.execute(
            "UPDATE subject_groups SET position = ?1, updated_at = ?2 WHERE id = ?3",
            params![position as i64, now, id],
        )?;
    }
    tx.commit()?;
    load_groups(conn)
}

fn set_favorite_inner(conn: &Connection, id: &str, favorite: bool) -> Result<Subject, AppError> {
    require_subject(conn, id)?;
    conn.execute(
        "UPDATE subjects SET is_favorite = ?1, updated_at = ?2 WHERE id = ?3",
        params![if favorite { 1 } else { 0 }, chrono::Utc::now().to_rfc3339(), id],
    )?;
    require_subject(conn, id)
}

fn move_subject_inner(conn: &Connection, subject_id: &str, group_id: Option<String>) -> Result<Subject, AppError> {
    require_subject(conn, subject_id)?;
    let group_id = clean_optional(group_id);
    if let Some(group_id) = group_id.as_deref() {
        ensure_group_exists(conn, group_id)?;
    }
    conn.execute(
        "UPDATE subjects SET group_id = ?1, updated_at = ?2 WHERE id = ?3",
        params![group_id, chrono::Utc::now().to_rfc3339(), subject_id],
    )?;
    require_subject(conn, subject_id)
}

fn reorder_subjects_inner(conn: &Connection, subject_ids: &[String]) -> Result<Vec<Subject>, AppError> {
    let mut seen = HashSet::new();
    let tx = conn.unchecked_transaction()?;
    for (position, id) in subject_ids.iter().enumerate() {
        if !seen.insert(id.as_str()) {
            return Err(AppError::new("Subject order contains duplicates"));
        }
        let affected = tx.execute(
            "UPDATE subjects SET sort_order = ?1 WHERE id = ?2",
            params![position as i64, id],
        )?;
        if affected == 0 {
            return Err(AppError::new("Cannot reorder an unknown subject"));
        }
    }
    tx.commit()?;
    load_subjects(conn, true)
}

fn touch_subject_inner(conn: &Connection, id: &str) -> Result<(), AppError> {
    let affected = conn.execute(
        "UPDATE subjects SET last_opened_at = ?1 WHERE id = ?2",
        params![chrono::Utc::now().to_rfc3339(), id],
    )?;
    if affected == 0 {
        return Err(AppError::new("Subject not found"));
    }
    Ok(())
}

#[tauri::command]
pub fn list_subjects(state: State<'_, DbState>, include_archived: Option<bool>) -> Result<Vec<Subject>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    load_subjects(&conn, include_archived.unwrap_or(false))
}

#[tauri::command]
pub fn get_subject(state: State<'_, DbState>, id: String) -> Result<Option<Subject>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    find_subject(&conn, &id)
}

#[tauri::command]
pub fn create_subject(state: State<'_, DbState>, input: CreateSubjectInput) -> Result<Subject, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    let subject = create_subject_inner(&conn, input)?;
    conn.execute(
        "INSERT INTO activity_logs (id, subject_id, entity_type, entity_id, action, title, details, created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
        params![Uuid::new_v4().to_string(), subject.id, "subject", subject.id, "created", format!("Created subject: {}", subject.name), Option::<String>::None, subject.created_at],
    )?;
    Ok(subject)
}

#[tauri::command]
pub fn update_subject(state: State<'_, DbState>, input: UpdateSubjectInput) -> Result<Subject, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    update_subject_inner(&conn, input)
}

fn collect_ids(conn: &rusqlite::Connection, sql: &str, id: &str) -> Result<Vec<String>, AppError> {
    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map(params![id], |r| r.get(0))?;
    Ok(rows.collect::<Result<Vec<_>, _>>()?)
}

#[tauri::command]
pub fn delete_subject(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    // Collect child entity IDs for attachment cleanup before cascade delete
    let note_ids = collect_ids(&conn, "SELECT id FROM notes WHERE subject_id=?1", &id)?;
    let assignment_ids = collect_ids(&conn, "SELECT id FROM assignments WHERE subject_id=?1", &id)?;
    let resource_ids = collect_ids(&conn, "SELECT id FROM resources WHERE subject_id=?1", &id)?;
    let feedback_ids = collect_ids(&conn, "SELECT id FROM teacher_feedback WHERE subject_id=?1", &id)?;
    let certificate_ids = collect_ids(&conn, "SELECT id FROM certificates WHERE subject_id=?1", &id)?;
    let test_ids = collect_ids(&conn, "SELECT id FROM test_results WHERE subject_id=?1", &id)?;
    let goal_ids = collect_ids(&conn, "SELECT id FROM academic_goals WHERE subject_id=?1", &id)?;
    let revision_ids = collect_ids(&conn, "SELECT id FROM revision_topics WHERE subject_id=?1", &id)?;
    let timetable_ids = collect_ids(&conn, "SELECT id FROM timetable_entries WHERE subject_id=?1", &id)?;
    let event_ids = collect_ids(&conn, "SELECT id FROM calendar_events WHERE subject_id=?1", &id)?;

    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "note", &note_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "assignment", &assignment_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "resource", &resource_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "teacher_feedback", &feedback_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "certificate", &certificate_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "test_result", &test_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "academic_goal", &goal_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "revision_topic", &revision_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "timetable_entry", &timetable_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "calendar_event", &event_ids)?;
    cleanup_entity_attachments_bulk(&conn, &state.attachments_dir, "subject", &[id.clone()])?;

    let affected = conn.execute("DELETE FROM subjects WHERE id = ?1", params![id])?;
    if affected == 0 {
        return Err(AppError::new("Subject not found"));
    }
    Ok(())
}

#[tauri::command]
pub fn list_subject_groups(state: State<'_, DbState>) -> Result<Vec<SubjectGroup>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    load_groups(&conn)
}

#[tauri::command]
pub fn create_subject_group(state: State<'_, DbState>, input: CreateSubjectGroupInput) -> Result<SubjectGroup, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    create_group_inner(&conn, input)
}

#[tauri::command]
pub fn update_subject_group(state: State<'_, DbState>, input: UpdateSubjectGroupInput) -> Result<SubjectGroup, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    update_group_inner(&conn, input)
}

#[tauri::command]
pub fn delete_subject_group(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    delete_group_inner(&conn, &id)
}

#[tauri::command]
pub fn reorder_subject_groups(state: State<'_, DbState>, group_ids: Vec<String>) -> Result<Vec<SubjectGroup>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    reorder_groups_inner(&conn, &group_ids)
}

#[tauri::command]
pub fn set_subject_favorite(state: State<'_, DbState>, id: String, favorite: bool) -> Result<Subject, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    set_favorite_inner(&conn, &id, favorite)
}

#[tauri::command]
pub fn move_subject_to_group(state: State<'_, DbState>, subject_id: String, group_id: Option<String>) -> Result<Subject, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    move_subject_inner(&conn, &subject_id, group_id)
}

#[tauri::command]
pub fn reorder_subjects(state: State<'_, DbState>, subject_ids: Vec<String>) -> Result<Vec<Subject>, AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    reorder_subjects_inner(&conn, &subject_ids)
}

#[tauri::command]
pub fn touch_subject(state: State<'_, DbState>, id: String) -> Result<(), AppError> {
    let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
    touch_subject_inner(&conn, &id)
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
            "scholaros-subjects-test-{}-{id}",
            std::process::id()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir.join("subjects-test.db")
    }

    fn open_db(path: &std::path::Path) -> Connection {
        let conn = Connection::open(path).unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        crate::db::migrations::run(&conn).unwrap();
        conn
    }

    fn insert_subject(conn: &Connection, id: &str, group_id: Option<&str>, sort_order: i64) {
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO subjects (id, name, icon, color, status, group_id, sort_order, created_at, updated_at)
             VALUES (?1, ?2, 'BookOpen', '#4F46E5', 'active', ?3, ?4, ?5, ?5)",
            params![id, format!("Subject {id}"), group_id, sort_order, now],
        )
        .unwrap();
    }

    fn create_group(conn: &Connection, name: &str) -> SubjectGroup {
        create_group_inner(conn, CreateSubjectGroupInput { name: name.to_string(), color: None }).unwrap()
    }

    #[test]
    fn subjects_are_listed_in_manual_sort_order() {
        let path = temp_db_path();
        let conn = open_db(&path);
        insert_subject(&conn, "subject-c", None, 3);
        insert_subject(&conn, "subject-a", None, 1);
        insert_subject(&conn, "subject-b", None, 2);

        let subjects = load_subjects(&conn, false).unwrap();
        assert_eq!(
            subjects.iter().map(|subject| subject.id.as_str()).collect::<Vec<_>>(),
            vec!["subject-a", "subject-b", "subject-c"]
        );
        assert!(subjects.iter().all(|subject| !subject.is_favorite && subject.group_id.is_none()));
    }

    #[test]
    fn reordering_subjects_persists_the_new_order() {
        let path = temp_db_path();
        let conn = open_db(&path);
        insert_subject(&conn, "subject-a", None, 0);
        insert_subject(&conn, "subject-b", None, 1);
        insert_subject(&conn, "subject-c", None, 2);

        reorder_subjects_inner(&conn, &["subject-c".into(), "subject-a".into(), "subject-b".into()]).unwrap();

        let subjects = load_subjects(&conn, false).unwrap();
        assert_eq!(
            subjects.iter().map(|subject| subject.id.as_str()).collect::<Vec<_>>(),
            vec!["subject-c", "subject-a", "subject-b"]
        );
    }

    #[test]
    fn favorite_flag_round_trips_without_duplicating_subjects() {
        let path = temp_db_path();
        let conn = open_db(&path);
        insert_subject(&conn, "subject-a", None, 0);

        let updated = set_favorite_inner(&conn, "subject-a", true).unwrap();
        assert!(updated.is_favorite);

        let subjects = load_subjects(&conn, false).unwrap();
        assert_eq!(subjects.len(), 1);
        assert!(subjects[0].is_favorite);

        let cleared = set_favorite_inner(&conn, "subject-a", false).unwrap();
        assert!(!cleared.is_favorite);
    }

    #[test]
    fn deleting_a_group_keeps_its_subjects_and_ungroups_them() {
        let path = temp_db_path();
        let conn = open_db(&path);
        let group = create_group(&conn, "Sciences");
        insert_subject(&conn, "subject-a", Some(&group.id), 0);

        delete_group_inner(&conn, &group.id).unwrap();

        let groups = load_groups(&conn).unwrap();
        assert!(groups.is_empty());

        let subject = require_subject(&conn, "subject-a").unwrap();
        assert_eq!(subject.group_id, None);
    }

    #[test]
    fn moving_a_subject_between_groups_validates_membership() {
        let path = temp_db_path();
        let conn = open_db(&path);
        let sciences = create_group(&conn, "Sciences");
        let arts = create_group(&conn, "Arts");
        insert_subject(&conn, "subject-a", Some(&sciences.id), 0);

        let moved = move_subject_inner(&conn, "subject-a", Some(arts.id.clone())).unwrap();
        assert_eq!(moved.group_id.as_deref(), Some(arts.id.as_str()));

        let ungrouped = move_subject_inner(&conn, "subject-a", None).unwrap();
        assert!(ungrouped.group_id.is_none());

        assert!(move_subject_inner(&conn, "subject-a", Some("missing-group".into())).is_err());
    }

    #[test]
    fn groups_can_be_reordered() {
        let path = temp_db_path();
        let conn = open_db(&path);
        let first = create_group(&conn, "Sciences");
        let second = create_group(&conn, "Mathematics");
        let third = create_group(&conn, "Humanities");

        let reordered = reorder_groups_inner(
            &conn,
            &[third.id.clone(), first.id.clone(), second.id.clone()],
        )
        .unwrap();

        assert_eq!(
            reordered.iter().map(|group| group.name.as_str()).collect::<Vec<_>>(),
            vec!["Humanities", "Sciences", "Mathematics"]
        );
        assert_eq!(
            reordered.iter().map(|group| group.position).collect::<Vec<_>>(),
            vec![0, 1, 2]
        );
    }

    #[test]
    fn touching_a_subject_updates_the_recent_opened_timestamp() {
        let path = temp_db_path();
        let conn = open_db(&path);
        insert_subject(&conn, "subject-a", None, 0);
        insert_subject(&conn, "subject-b", None, 1);

        touch_subject_inner(&conn, "subject-a").unwrap();

        let first = require_subject(&conn, "subject-a").unwrap();
        let second = require_subject(&conn, "subject-b").unwrap();
        assert!(first.last_opened_at.is_some());
        assert!(second.last_opened_at.is_none());
    }

    #[test]
    fn creating_a_subject_appends_it_to_the_end_of_the_order() {
        let path = temp_db_path();
        let conn = open_db(&path);
        insert_subject(&conn, "subject-a", None, 5);

        let created = create_subject_inner(
            &conn,
            CreateSubjectInput {
                name: "  New Subject  ".to_string(),
                icon: None,
                color: None,
                description: Some("  ".to_string()),
                teacher: None,
                academic_level: None,
                start_date: None,
                custom_tags: None,
                group_id: None,
            },
        )
        .unwrap();

        assert_eq!(created.name, "New Subject");
        assert_eq!(created.sort_order, 6);
        assert!(created.description.is_none());
        assert_eq!(load_subjects(&conn, false).unwrap().len(), 2);
    }
}
