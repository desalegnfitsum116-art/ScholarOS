/* TEMPORARY browser test harness: an in-memory stand-in for the Rust backend. */
/* It lives only on disk for Phase 7 verification and is never part of the app build. */

type Row = Record<string, unknown>;

const now = () => new Date().toISOString();
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `id-${Math.random().toString(16).slice(2)}`);

interface Block {
  id: string;
  workspaceLayoutId: string;
  blockType: string;
  blockPosition: number;
  blockSize: string;
  isVisible: boolean;
  isPinned: boolean;
  configuration: string;
  createdAt: string;
  updatedAt: string;
}

interface Widget {
  id: string;
  dashboardLayoutId: string;
  widgetType: string;
  widgetPosition: number;
  widgetSize: string;
  isVisible: boolean;
  isPinned: boolean;
  configuration: string;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_BLOCKS: [string, string][] = [
  ["overview", "large"],
  ["upcoming_deadlines", "medium"],
  ["performance_summary", "medium"],
  ["notes", "medium"],
  ["assignments", "medium"],
  ["test_results", "medium"],
  ["resources", "medium"],
  ["revision", "medium"],
  ["goals", "medium"],
  ["feedback", "medium"],
  ["certificates", "medium"],
  ["recent_activity", "large"],
];

const DEFAULT_WIDGETS: [string, string][] = [
  ["my_subjects", "large"],
  ["upcoming_deadlines", "medium"],
  ["performance_overview", "medium"],
  ["recent_activity", "large"],
  ["academic_goals", "medium"],
  ["pinned_notes", "medium"],
  ["quick_actions", "large"],
];

export interface MockBackend {
  db: Record<string, Row[]>;
  layouts: Record<string, { id: string; subjectId: string; layoutName: string; createdAt: string; updatedAt: string }>;
  blocks: Block[];
  dashboard: { id: string; layoutName: string; createdAt: string; updatedAt: string } | null;
  widgets: Widget[];
  calls: string[];
  seed: () => void;
}

function subjectRow(input: Row): Row {
  const stamp = now();
  return {
    id: uid(),
    name: String(input.name ?? "Untitled").trim(),
    icon: input.icon || "BookOpen",
    color: input.color || "#4F46E5",
    description: input.description || null,
    teacher: input.teacher || null,
    academicLevel: input.academicLevel || null,
    startDate: input.startDate || null,
    status: "active",
    customTags: input.customTags || null,
    groupId: null,
    isFavorite: false,
    sortOrder: 0,
    lastOpenedAt: null,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

function defaultBlock(layoutId: string, blockType: string, blockSize: string, index: number): Block {
  const stamp = now();
  return {
    id: uid(),
    workspaceLayoutId: layoutId,
    blockType,
    blockPosition: index,
    blockSize,
    isVisible: true,
    isPinned: false,
    configuration: "{}",
    createdAt: stamp,
    updatedAt: stamp,
  };
}

function defaultWidget(layoutId: string, widgetType: string, widgetSize: string, index: number): Widget {
  const stamp = now();
  return {
    id: uid(),
    dashboardLayoutId: layoutId,
    widgetType,
    widgetPosition: index,
    widgetSize,
    isVisible: true,
    isPinned: false,
    configuration: "{}",
    createdAt: stamp,
    updatedAt: stamp,
  };
}

const backend: MockBackend = {
  db: {
    subjects: [],
    groups: [],
    notes: [],
    folders: [],
    assignments: [],
    tests: [],
    resources: [],
    feedback: [],
    certificates: [],
    revision: [],
    goals: [],
    activity: [],
    timetable: [],
    calendar: [],
    attachments: [],
    settings: [],
  },
  layouts: {},
  blocks: [],
  dashboard: null,
  widgets: [],
  calls: [],
  seed() {
    const a = subjectRow({ name: "Biology", icon: "Microscope", color: "#059669", teacher: "Dr. Nguyen" });
    const b = subjectRow({ name: "Mathematics", icon: "Calculator", color: "#2563EB", teacher: "Ms. Patel" });
    a.sortOrder = 0;
    b.sortOrder = 1;
    b.isFavorite = true;
    backend.db.subjects.push(a, b);
    backend.db.notes.push({
      id: uid(), subjectId: a.id, folderId: null, title: "Cell membranes", content: "Phospholipid bilayer overview.",
      isPinned: true, tags: ["Exams"], createdAt: now(), updatedAt: now(),
    });
    backend.db.assignments.push({
      id: uid(), subjectId: a.id, title: "Lab report", description: null, dateAssigned: null,
      dueDate: new ISO().plusDays(5), status: "in_progress", priority: "high", notes: null,
      createdAt: now(), updatedAt: now(),
    });
    backend.db.tests.push({
      id: uid(), subjectId: a.id, name: "Cells quiz", testDate: new ISO().day(-3), score: 18, maxScore: 20,
      percentage: 90, grade: "A", assessmentType: "Quiz", teacherComments: null, personalReflection: null,
      gradingScale: "percentage", createdAt: now(), updatedAt: now(),
    });
    backend.db.goals.push({
      id: uid(), subjectId: b.id, title: "Reach 90% average", description: null, targetDate: null,
      completed: false, progress: 40, category: "Grade", createdAt: now(), updatedAt: now(),
    });
    backend.db.activity.push({
      id: uid(), subjectId: a.id, entityType: "note", entityId: null, action: "created",
      title: "Created note: Cell membranes", details: null, createdAt: now(),
    });
  },
};

class ISO {
  private date: Date;
  constructor() {
    this.date = new Date();
  }
  day(offset: number) {
    this.date.setDate(this.date.getDate() + offset);
    return this.date.toISOString().slice(0, 10);
  }
  plusDays(offset: number) {
    return this.day(offset);
  }
}

function sortedSubjects(includeArchived: boolean) {
  return backend.db.subjects
    .filter((subject) => includeArchived || subject.status === "active")
    .sort((a, b) => Number(a.sortOrder) - Number(b.sortOrder));
}

function ensureLayout(subjectId: string) {
  if (!backend.db.subjects.some((subject) => subject.id === subjectId)) {
    throw { message: "Subject not found" };
  }
  const existing = backend.layouts[subjectId];
  if (existing) {
    return {
      ...existing,
      blocks: backend.blocks
        .filter((block) => block.workspaceLayoutId === existing.id)
        .sort((a, b) => a.blockPosition - b.blockPosition),
    };
  }
  const stamp = now();
  const layout = { id: uid(), subjectId, layoutName: "Default", createdAt: stamp, updatedAt: stamp };
  backend.layouts[subjectId] = layout;
  DEFAULT_BLOCKS.forEach(([type, size], index) => backend.blocks.push(defaultBlock(layout.id, type, size, index)));
  return { ...layout, blocks: backend.blocks.filter((block) => block.workspaceLayoutId === layout.id) };
}

function ensureDashboard() {
  if (backend.dashboard) {
    return {
      ...backend.dashboard,
      widgets: backend.widgets
        .filter((widget) => widget.dashboardLayoutId === backend.dashboard!.id)
        .sort((a, b) => a.widgetPosition - b.widgetPosition),
    };
  }
  const stamp = now();
  backend.dashboard = { id: "main-dashboard", layoutName: "Default", createdAt: stamp, updatedAt: stamp };
  DEFAULT_WIDGETS.forEach(([type, size], index) => backend.widgets.push(defaultWidget("main-dashboard", type, size, index)));
  return { ...backend.dashboard, widgets: backend.widgets.filter((widget) => widget.dashboardLayoutId === "main-dashboard") };
}

function table(key: string): Row[] {
  return backend.db[key] ?? (backend.db[key] = []);
}

function saveRecord(key: string, input: Row, required: string, defaults: Row = {}): Row {
  const rows = table(key);
  const id = (input.id as string | undefined) ?? uid();
  const existing = rows.find((row) => row.id === id);
  const stamp = now();
  if (existing) {
    Object.assign(existing, input, { id, updatedAt: stamp });
    return existing;
  }
  if (!String(input[required] ?? "").trim()) {
    throw { message: `${required} is required` };
  }
  const row: Row = {
    id,
    ...defaults,
    ...input,
    createdAt: stamp,
    updatedAt: stamp,
  };
  rows.push(row);
  return row;
}

function removeRecord(key: string, id: string) {
  backend.db[key] = table(key).filter((row) => row.id !== id);
}

function toBlocks(inputs: Row[]): Block[] {
  const stamp = now();
  return inputs.map((input, index) => ({
    id: (input.id as string | undefined) ?? uid(),
    workspaceLayoutId: "",
    blockType: String(input.blockType),
    blockPosition: index,
    blockSize: (input.blockSize as string | undefined) ?? "medium",
    isVisible: (input.isVisible as boolean | undefined) ?? true,
    isPinned: (input.isPinned as boolean | undefined) ?? false,
    configuration: (input.configuration as string | undefined) ?? "{}",
    createdAt: stamp,
    updatedAt: stamp,
  }));
}

async function handle(cmd: string, args: Record<string, unknown> = {}): Promise<unknown> {
  backend.calls.push(cmd);
  switch (cmd) {
    case "plugin:app|version": return "1.1.0";
    case "plugin:updater|check": return null;
    case "get_db_info": return { dbPath: "C:/mock/scholaros.db", attachmentsDir: "C:/mock/attachments", dbSizeBytes: 4096, subjectCount: backend.db.subjects.length, noteCount: backend.db.notes.length, assignmentCount: backend.db.assignments.length, attachmentCount: 0 };

    case "list_subjects": return sortedSubjects(Boolean(args.includeArchived));
    case "get_subject": return backend.db.subjects.find((subject) => subject.id === args.id) ?? null;
    case "create_subject": {
      const row = subjectRow(args.input as Row);
      const max = backend.db.subjects.reduce((value, get => Math.max(value, Number(get.sortOrder))), -1);
      row.sortOrder = max + 1;
      backend.db.subjects.push row!;
      backend.db.activity.unshift({ id: uid(), subjectId: row.id, entityType: "subject", entityId: row.id, action: "created", title: `Created subject: ${row.name}`, details: null, createdAt: now() });
      return row;
    }
    case "update_subject": {
      return saveRecord("subjects", args.input as Row, "name");
    }
    case "delete_subject": {
      backend.db.subjects = backend.db.subjects.filter((subject) => subject.id !== args.id);
      return null;
    }
    case "list_subject_groups":
      return [...backend.db.groups].sort((a, b) => Number(a.position) - Number(b.position));
    case "create_subject_group": {
      const input = args.input as Row;
      const group = { id: uid(), name: String(input.name).trim(), color: input.color ?? null, position: backend.db.groups.length, createdAt: now(), updatedAt: now() };
      backend.db.groups.push(group);
      return group;
    }
    case "update_subject_group": {
      const input = args.input as Row;
      const group = backend.db.groups.find((row) => row.id === input.id);
      if (!group) throw { message: "Subject group not found" };
      Object.assign(group, { name: String(input.name).trim(), color: input.color ?? null, updatedAt: now() });
      return group;
    }
    case "delete_subject_group": {
      backend.db.subjects.forEach((subject) => { if (subject.groupId === args.id) subject.groupId = null; });
      backend.db.groups = backend.db.groups.filter((group) => group.id !== args.id);
      return null;
    }
    case "reorder_subject_groups": {
      (args.groupIds as string[]).forEach((id, index) => {
        const group = backend.db.groups.find((row) => row.id === id);
        if (group) group.position = index;
      });
      return [...backend.db.groups].sort((a, b) => Number(a.position) - Number(b.position));
    }
    case "set_subject_favorite": {
      const subject = backend.db.subjects.find((row) => row.id === args.id);
      if (!subject) throw { message: "Subject not found" };
      subject.isFavorite = Boolean(args.favorite);
      return subject;
    }
    case "move_subject_to_group": {
      const subject = backend.db.subjects.find((row) => row.id === args.subjectId);
      if (!subject) throw { message: "Subject not found" };
      subject.groupId = args.groupId ?? null;
      return subject;
    }
    case "reorder_subjects": {
      (args.subjectIds as string[]).forEach((id, index) => {
        const subject = backend.db.subjects.find((row) => row.id === id);
        if (subject) subject.sortOrder = index;
      });
      return sortedSubjects(true);
    }
    case "touch_subject": {
      const subject = backend.db.subjects.find((row) => row.id === args.id);
      if (subject) subject.lastOpenedAt = now();
      return null;
    }

    case "list_notes": return table("notes").filter((note) => note.subjectId === args.subjectId).sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
    case "list_all_notes": return table("notes");
    case "save_note": {
      const input = args.input as Row;
      const existing = input.id ? table("notes").find((note) => note.id === input.id) : null;
      const merged = { ...(existing ?? {}), ...input } as Row;
      if (existing && merged.content === undefined) merged.content = existing.content;
      return saveRecord("notes", { ...merged, tags: input.tags ?? [] }, "title", { subjectId: input.subjectId, folderId: null });
    }
    case "delete_note": removeRecord("notes", String(args.id)); return null;
    case "list_note_folders": return table("folders").filter((folder) => folder.subjectId === args.subjectId);
    case "save_note_folder": return saveRecord("folders", args.input as Row, "name", { subjectId: (args.input as Row).subjectId, parentId: null });
    case "delete_note_folder": {
      table("notes").forEach((note) => { if (note.folderId === args.id) note.folderId = null; });
      removeRecord("folders", String(args.id));
      return null;
    }

    case "list_assignments": return table("assignments").filter((row) => row.subjectId === args.subjectId);
    case "list_all_assignments": return table("assignments");
    case "save_assignment": return saveRecord("assignments", args.input as Row, "title", { status: "not_started", priority: "medium" });
    case "delete_assignment": removeRecord("assignments", String(args.id)); return null;

    case "list_test_results": return table("tests").filter((row) => row.subjectId === args.subjectId);
    case "list_all_test_results": return table("tests");
    case "save_test_result": return saveRecord("tests", args.input as Row, "name");
    case "delete_test_result": removeRecord("tests", String(args.id)); return null;

    case "list_resources": return table("resources").filter((row) => row.subjectId === args.subjectId);
    case "list_all_resources": return table("resources");
    case "save_resource": return saveRecord("resources", args.input as Row, "title", { resourceType: "other", tags: [] });
    case "delete_resource": removeRecord("resources", String(args.id)); return null;

    case "list_teacher_feedback": return table("feedback").filter((row) => row.subjectId === args.subjectId);
    case "list_all_teacher_feedback": return table("feedback");
    case "save_teacher_feedback": return saveRecord("feedback", args.input as Row, "title", { content: "", reviewed: false });
    case "delete_teacher_feedback": removeRecord("feedback", String(args.id)); return null;

    case "list_certificates": return table("certificates").filter((row) => row.subjectId === args.subjectId);
    case "list_all_certificates": return table("certificates");
    case "save_certificate": return saveRecord("certificates", args.input as Row, "title");
    case "delete_certificate": removeRecord("certificates", String(args.id)); return null;

    case "list_revision_topics": return table("revision").filter((row) => row.subjectId === args.subjectId);
    case "list_all_revision_topics": return table("revision");
    case "save_revision_topic": return saveRecord("revision", args.input as Row, "title", { completed: false, isPinned: false, checklist: [] });
    case "delete_revision_topic": removeRecord("revision", String(args.id)); return null;

    case "list_academic_goals": return table("goals").filter((row) => row.subjectId === args.subjectId);
    case "list_all_academic_goals": return table("goals");
    case "save_academic_goal": return saveRecord("goals", args.input as Row, "title", { completed: false });
    case "delete_academic_goal": removeRecord("goals", String(args.id)); return null;

    case "list_subject_activity": return table("activity").filter((row) => row.subjectId === args.subjectId);
    case "list_recent_activity": return table("activity").slice(0, Number(args.limit ?? 50));

    case "get_workspace_layout": return ensureLayout(String(args.subjectId));
    case "save_workspace_layout": {
      const subjectId = String(args.subjectId);
      const layout = ensureLayout(subjectId);
      const existingCreated = new Map(backend.blocks.map((block) => [block.id, block.createdAt]));
      backend.blocks = backend.blocks.filter((block) => block.workspaceLayoutId !== layout.id);
      const stamp = now();
      toBlocks(args.blocks as Row[]).forEach((block) => {
        block.workspaceLayoutId = layout.id;
        block.createdAt = existingCreated.get(block.id) ?? stamp;
        block.updatedAt = stamp;
        backend.blocks.push(block);
      });
      return ensureLayout(subjectId);
    }
    case "reset_workspace_layout": {
      const subjectId = String(args.subjectId);
      const layout = backend.layouts[subjectId];
      if (layout) backend.blocks = backend.blocks.filter((block) => block.workspaceLayoutId !== layout.id);
      delete backend.layouts[subjectId];
      return ensureLayout(subjectId);
    }

    case "get_dashboard_layout": return ensureDashboard();
    case "save_dashboard_layout": {
      const layout = ensureDashboard();
      const stamp = now();
      const saved: Widget[] = (args.widgets as Row[]).map((input, index) => ({
        id: (input.id as string | undefined) ?? uid(),
        dashboardLayoutId: layout.id,
        widgetType: String(input.widgetType),
        widgetPosition: index,
        widgetSize: (input.widgetSize as string | undefined) ?? "medium",
        isVisible: (input.isVisible as boolean | undefined) ?? true,
        isPinned: (input.isPinned as boolean | undefined) ?? false,
        configuration: (input.configuration as string | undefined) ?? "{}",
        createdAt: now(),
        updatedAt: stamp,
      }));
      backend.widgets = backend.widgets.filter((widget) => widget.dashboardLayoutId !== layout.id).concat(saved);
      return ensureDashboard();
    }
    case "reset_dashboard_layout": {
      backend.dashboard = null;
      backend.widgets = [];
      return ensureDashboard();
    }

    case "list_timetable_entries": return table("timetable");
    case "save_timetable_entry": return saveRecord("timetable", args.input as Row, "subjectId");
    case "delete_timetable_entry": removeRecord("timetable", String(args.id)); return null;

    case "list_calendar_events": return table("calendar");
    case "save_calendar_event": return saveRecord("calendar", args.input as Row, "title", { eventType: "event", allDay: false });
    case "delete_calendar_event": removeRecord("calendar", String(args.id)); return null;

    case "list_attachments": return [];
    case "import_attachment": return { id: uid(), entityType: args.entityType, entityId: args.entityId, originalName: args.fileName, storedName: "mock", relativePath: "mock", mimeType: args.mimeType ?? null, sizeBytes: 0, createdAt: now() };
    case "read_attachment_data": return { mimeType: "application/octet-stream", dataBase64: "", originalName: "mock" };
    case "delete_attachment": return null;

    case "get_setting": {
      const row = table("settings").find((entry) => entry.key === args.key);
      return row ? row.value : null;
    }
    case "set_setting": {
      const row = table("settings").find((entry) => entry.key === args.key);
      if (row) row.value = args.value;
      else table("settings").push({ key: args.key, value: args.value, updated_at: now() });
      return null;
    }
    case "list_settings": return table("settings");

    case "check_integrity": return { ok: true, integrityCheck: "ok", foreignKeyViolations: 0, missingAttachmentFiles: [], orphanAttachments: [] };
    case "pick_directory": return "C:/mock";
    case "pick_export_file": return "C:/mock/export.json";
    case "pick_import_file": return "C:/mock/export.json";

    default:
      // Unknown commands should not crash the UI in the harness.
      console.warn("[mock-tauri] unhandled command", cmd, args);
      return null;
  }
}

export function installMock() {
  backend.seed();
  (window as unknown as { __mockBackend?: MockBackend }).__mockBackend = backend;
  (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {
    invoke: (cmd: string, args: Record<string, unknown>) => handle(cmd, args),
    transformCallback: (callback: () => void) => {
      const id = Math.floor(Math.random() * 1_000_000);
      (window as unknown as Record<string, unknown>)[`_${id}`] = callback;
      return id;
    },
    convertFileSrc: (path: string) => path,
    metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main", windowLabel: "main" } },
  };
}
