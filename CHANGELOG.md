# Changelog

All notable changes to ScholarOS are documented in this file.

## [1.1.0] — 2026-12-06 — The Personalization Update

ScholarOS v1.1.0 is an enhancement of 1.0.0. It keeps the existing local-first architecture, records, navigation, branding, and Tauri configuration while adding personalization, richer academic records, better search, keyboard shortcuts, and clearer feedback.

### Added

- **Theme customization** — light, dark, and system themes.
- **Accent colour customization** — curated accent palette applied to primary actions, links, focus rings, and selected states.
- **Subject colours and icons** — per-subject colour and icon used across the sidebar, subject cards, tabs, and workspace.
- **Customizable subject Workspace tab** — add, remove, reorder, resize, hide, pin, and configure blocks. Academic blocks reference existing records read-only; custom blocks store their own configuration.
- **Workspace persistence** — one layout per subject, saved automatically and restorable to defaults.
- **Customizable dashboard** — add, remove, reorder, resize, hide, and pin widgets below the fixed statistics strip, with automatic persistence and restore-to-default.
- **Subject groups** — create, rename, reorder, collapse, and delete groups. Deleting a group ungroups its subjects and never deletes them.
- **Favourite subjects and recent subjects** — favourites appear in the sidebar; recently opened subjects appear on the Subjects page.
- **Manual subject ordering** — reorder subjects and groups; order persists locally.
- **Note folders and tags** — organize notes into folders, add tags, filter, and pin notes.
- **Lightweight Markdown notes** — dependency-free formatting toolbar and safe preview.
- **Richer test results** — per-record grading scale and percentage derived from each record's own score and maximum.
- **Resource tags and attachments** — tag resources, attach study files, and switch between grid and list views.
- **Revision checklists and pinning** — break revision topics into checklists with progress and pin priority topics.
- **Goal categories and progress** — categorize goals and track progress with completion controls.
- **Teacher feedback categories, review state, and personal responses** — capture feedback and record how you will act on it.
- **Certificate categories** — categorize achievements and view image/PDF attachments with zoom and download.
- **Improved global search** — search subjects, notes, assignments, test results, resources, certificates, goals, teacher feedback, and revision topics; results are grouped by type, show subject context and preview snippets, and support record-type and subject filters.
- **Search keyboard navigation** — move through results with arrow keys and open with Enter; recent searches persist locally.
- **Keyboard shortcuts** — `Ctrl/Cmd+K` search, `Ctrl/Cmd+N` new note in the Notes tab, `Ctrl/Cmd+Shift+N` new subject, `Ctrl/Cmd+,` open settings, plus a shortcut reference card in Settings.
- **Breadcrumbs** — subject workspaces now show Subjects → Subject navigation.
- **Toast notifications** — success and error feedback for key actions, alongside existing inline validation and error banners.
- **Shortcut awareness** — shortcuts are ignored while typing in form fields so they never interrupt editing.

### Changed

- Subject workspace and dashboard layouts are database-backed and auto-save.
- Global Assignments, Resources, Goals, and Academic Portfolio pages gained search, filters, sorting, and improved empty states.
- Notes, assignments, resources, certificates, feedback, revision, goals, and test-result editors gained better filtering, sorting, empty states, and loading indicators.
- Empty states now include relevant actions where appropriate.
- Page layouts use responsive grids, flexible filters, and scrollable tables for narrower windows.

### Fixed

- Test-result percentages always use each record's own maximum, avoiding incorrect results when grading scales differ.
- Updating note metadata (for example pinning) no longer wipes note content.
- Deleting a note folder unfiles its notes instead of deleting them.
- Deleting a subject group ungroups subjects instead of removing them.
- Certificate and resource attachments are handled consistently during viewing and deletion.

### Database

- Migration v2: `workspace_layouts` and `workspace_blocks`.
- Migration v3: `dashboard_layouts` and `dashboard_widgets`.
- Migration v4: `subject_groups`; `subjects.group_id`, `is_favorite`, `sort_order`, `last_opened_at`.
- Migration v5: `notes.tags`, `resources.tags`, `revision_topics.is_pinned`, `revision_topics.checklist`, `academic_goals.category`, `teacher_feedback.category`, `test_results.grading_scale`, plus supporting indexes.
- Migrations are additive and do not delete academic records.
- Export/import and backup/restore include the new tables.

### Upgrade notes

- Existing databases are upgraded in place on first launch.
- Existing subjects, notes, assignments, tests, resources, feedback, certificates, revision topics, goals, timetable entries, calendar events, settings, and attachments are preserved.
- Back up from **Data Management → Create backup** before upgrading if you want an extra copy.
- Version markers are now `1.1.0` in `package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json`.
