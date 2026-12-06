<p align="center">
  <img src="src/assets/ScholarOS-Text-Logo.png" width="300" alt="ScholarOS Logo">
</p>

# ScholarOS

ScholarOS is a local-first, open-source desktop academic productivity application for students. It helps organize subjects, notes, assignments, test results, resources, feedback, certificates, revision, goals, timetable, and calendar records in one private workspace.

> **v1.1.0 — The Personalization Update.** This release adds theme and accent customization, subject colours, customizable subject workspaces and dashboard widgets, subject groups and favourites, richer academic records, improved local search, keyboard shortcuts, and clearer feedback. Existing records and the local-first architecture are preserved.

## Key Principles

- **Local-first**: academic data is stored locally on your device.
- **Offline-capable**: core features work without an internet connection.
- **No cloud backend required**: ScholarOS does not require a ScholarOS-operated cloud service.
- **Privacy-focused**: no telemetry, no embedded private API keys, and no developer-owned cloud configuration required for core use.
- **Open source**: MIT licensed.

## Tech Stack

- **Desktop shell**: [Tauri 2](https://tauri.app/)
- **Frontend**: React 19 + TypeScript + Vite
- **Styling**: Tailwind CSS v4
- **Routing**: React Router (HashRouter)
- **State**: Zustand
- **Local database**: SQLite via `rusqlite` (bundled)
- **Native backend**: Rust Tauri commands

## Implemented Features

### Foundation & Data
- Local SQLite database in the app data directory with schema migrations.
- App-managed `attachments/` directory for uploaded files.
- Activity logging for key record creation events.
- Local settings persistence (theme, display name, sidebar state).
- Database migrations are additive: existing records are preserved when upgrading.

### Personalization
- **Theme**: light, dark, or follow the system.
- **Accent colour**: choose from curated accents used for primary actions, links, focus rings, and selected states.
- **Display name**: personalize the dashboard greeting.
- **Subject colours**: assign a colour and icon to each subject; colours flow through the sidebar, subject cards, tabs, and workspace.
- All appearance preferences persist locally.

### Subjects & Workspace
- Create, edit, archive, restore, and delete subjects.
- Organize subjects into collapsible groups, mark favourites, reorder manually, and jump back into recently opened subjects.
- Per-subject workspace with tabs: Workspace, Overview, Notes, Test Results, Assignments, Resources, Feedback, Certificates, Revision, Goals, History.
- **Customizable Workspace tab**: add, remove, reorder (drag-and-drop or move buttons), resize (small/medium/large), hide, and pin blocks. Academic blocks read existing subject records; custom blocks store only their own configuration. Layouts auto-save per subject and can be restored to defaults.

### Academic Records
- **Notes**: create, edit, pin, delete notes per subject; organize into folders; add tags; lightweight Markdown formatting and safe preview.
- **Test Results**: record score/max/percentage/grade, assessment type, grading scale, comments, reflection. Percentages use each record's own maximum, so mixed grading scales are safe.
- **Assignments**: title, description, due date, status, priority, notes; priority and deadline filters.
- **Resources**: title, type, URL, description, personal comments, tags, attachments, and grid/list views.
- **Teacher Feedback**: teacher, date, category, content, improvement suggestions, personal response, and reviewed state.
- **Revision**: topics with pinning, completion state, and per-topic checklists with progress.
- **Goals**: subject goals with category, target date, progress, and completion.
- **History**: per-subject activity log.

### Certificates & Portfolio
- Certificate metadata: title, issuing organization, date received, category, description.
- Upload certificate files: **PNG, JPG, JPEG, WebP, PDF**.
- Local attachment storage in the app attachments directory.
- In-app viewer: image preview with zoom in/out; PDF preview via embedded viewer.
- Certificates appear in subject workspace and global Academic Portfolio.
- Attachment records are included in database backups; attachment files are included in folder backups.

### Timetable & Calendar
- Dedicated Timetable page with week/day views, CRUD, and conflict detection.
- Dedicated Calendar page with month and day/list views, event CRUD.
- **ICS export/import** for local calendar interoperability.
- External calendar integrations (Google Calendar / Microsoft Outlook / Microsoft 365) are **not built-in** by default because secure OAuth/app registration typically requires application-specific configuration. ScholarOS avoids embedding private OAuth secrets or requiring developer-owned cloud infrastructure. ICS import/export is the supported local-first alternative.

### Dashboard
- Fixed top stat strip with real local counts and averages.
- **Customizable dashboard**: add, remove, reorder, resize, hide, and pin widgets. Available widgets cover subject overview, upcoming assignments, recent activity, goals, revision, test performance, and quick actions. The dashboard layout persists locally and can be restored to defaults.

### Global Organization
- Global Assignments, Resources, Goals, and Academic Portfolio pages with search, subject filters, record-type filters, sorting, and helpful empty states.
- Dashboard overview with real local stats, subject overview, upcoming assignments, and recent activity.
- Local search modal (Ctrl/Cmd+K) across subjects, notes, assignments, test results, resources, certificates, goals, teacher feedback, and revision topics.
- Search results are grouped by record type, show subject context and preview snippets, support record-type and subject filters, and can be navigated with the keyboard.
- Recent searches are stored locally for quick repeat access.

### Keyboard Shortcuts
- `Ctrl/Cmd + K` — open global search.
- `Ctrl/Cmd + N` — create a new note while viewing a subject's Notes tab.
- `Ctrl/Cmd + Shift + N` — create a new subject.
- `Ctrl/Cmd + ,` — open Settings.
- Shortcuts are ignored while typing in an input, textarea, or select so they never interrupt editing. A reference card is available in **Settings**.

### Navigation & Feedback
- Breadcrumbs on subject workspaces for predictable navigation back to Subjects.
- Toast notifications for successful and failed actions.
- Inline validation, loading indicators, confirmation dialogs, and upload feedback throughout the app.
- Responsive page layouts, collapsible sidebar, and grids that adapt to narrow windows.

### Data Management
- Database/storage info and record counts.
- Full folder backup creation (database + attachments + manifest).
- Backup restore (replaces current local DB and attachments; confirmation required).
- JSON export/import for database records (import uses INSERT OR REPLACE by ID; backup recommended first).
- Integrity check: SQLite integrity, foreign-key check, missing attachment file detection, orphan attachment file detection.

## Customization Guide

### Theme, accent, and profile
1. Open **Settings**.
2. Under **Appearance**, choose Light, Dark, or System, then pick an accent colour.
3. Under **Profile**, set the display name used in the dashboard greeting.

### Subject colour and icon
1. Open **My Subjects** and edit a subject (or create one).
2. Choose an icon and colour. The colour is used across the sidebar, subject card, tabs, and workspace accents.

### Subject workspace
1. Open a subject and select the **Workspace** tab.
2. Choose **Edit layout** to add blocks, remove blocks, or open block settings.
3. Reorder blocks by dragging them or using the move up/down buttons.
4. Resize blocks to small, medium, or large; hide or pin blocks as needed.
5. Changes save automatically per subject. Use **Restore default layout** to start again.

### Dashboard
1. Open **Dashboard**.
2. Choose **Customize** to add widgets, remove widgets, reorder them, resize them, or hide/pin them.
3. Changes save automatically. The fixed top statistics strip always stays visible.
4. Use **Restore default dashboard** to return to the original widget set.

### Groups, favourites, and recents
1. Open **My Subjects** and enable **Organize**.
2. Create groups, move subjects between groups, and star favourites.
3. Favourites and collapsible groups appear in the sidebar; recently opened subjects appear on the Subjects page.
4. Deleting a group never deletes its subjects — they become ungrouped.

## Local Storage

ScholarOS stores data in the Tauri app data directory:

- `scholaros.db` - SQLite database (WAL mode enabled)
- `attachments/` - uploaded attachment files

The exact paths are shown in **Data Management** inside the app.

### Database migrations

ScholarOS upgrades an existing database in place using ordered, additive migrations. The v1.1.0 release adds migrations for:

- `workspace_layouts` / `workspace_blocks` (customizable subject workspace).
- `dashboard_layouts` / `dashboard_widgets` (customizable dashboard).
- `subject_groups` plus favourite/order/recent columns on `subjects`.
- Richer academic fields (note and resource tags, revision pinning and checklists, goal and feedback categories, test grading scale).

No migration deletes academic records. Back up your data from **Data Management** before upgrading if you want an extra safety copy.

## Backup & Restore

- **Create backup**: choose a destination folder; ScholarOS creates a timestamped `ScholarOS-backup-*` folder containing `scholaros.db`, `attachments/`, and `manifest.json`.
- **Restore backup**: choose a backup folder containing a valid `manifest.json` and `scholaros.db`. Restore overwrites current local data and reloads the app.
- **JSON export/import**: exports/imports database table records. Use full folder backup when you need guaranteed attachment file inclusion.

## Calendar Integration Limitations

- **Google/Microsoft direct sync**: not implemented as a built-in default. These providers generally require OAuth app registration/client configuration. Embedding developer-owned secrets in an open-source desktop app is not secure.
- **Supported local alternative**: ICS (`.ics`) import/export from the Calendar page.
- **Future integrations**: should be optional, user-configured, and documented with clear privacy/security tradeoffs.

## Certificate OCR

- Local text extraction/OCR is **not implemented** in this version.
- The certificate system supports upload, metadata, preview, zoom (images), and PDF viewing.
- Any future OCR should be optional, local-only, and must not transmit certificate files to external services.

## Development
You may go to the Releases tab and download the latest release 

OR

Do the Following steps

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS recommended)
- [Rust](https://www.rust-lang.org/tools/install)
- Tauri system prerequisites for your OS: https://tauri.app/start/prerequisites/

### Install

```bash
npm install
```

### Run in development

```bash
npm run tauri dev
```

### Frontend build

```bash
npm run build
```

### Rust check

```bash
cargo check --manifest-path src-tauri/Cargo.toml
```

### Production desktop build

```bash
npm run tauri build
```

## Project Structure

```text
src/                    # React frontend
  components/           # Shared UI/layout/feedback components
  features/             # Feature pages and subject workspace sections
  lib/tauri/            # Typed Tauri invoke wrappers
  stores/               # Zustand stores
  types/                # Shared TypeScript types
src-tauri/              # Rust/Tauri backend
  src/commands/         # Tauri command handlers
  src/db/               # SQLite connection and migrations
  src/models/           # Rust data models
  src/services/         # Backend services/helpers
```

## Security & Privacy Notes

- No telemetry or analytics.
- No embedded private API keys or OAuth client secrets.
- User data stays local unless the user explicitly exports/backups files.
- Do not commit personal databases, attachments, backups, or credentials.

## License

[MIT](./LICENSE)
