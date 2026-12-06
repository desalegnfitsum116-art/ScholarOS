import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award, BookOpen, Briefcase, Clock, ClipboardList, FileText, FolderOpen,
  ListChecks, MessageSquare, Search, Target,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Modal } from "../ui/Modal";
import { Input } from "../ui/Input";
import { Select } from "../ui/Select";
import { useSubjectStore } from "../../stores/subjectStore";
import { db } from "../../lib/tauri/database";
import { cn } from "../../lib/utils";
import type {
  AcademicGoal, Assignment, Certificate, Note, Resource, RevisionTopic,
  TeacherFeedback, TestResult,
} from "../../types/database";

const RECORD_KINDS = [
  "Subject",
  "Assignment",
  "Test result",
  "Resource",
  "Certificate",
  "Goal",
  "Note",
  "Teacher feedback",
  "Revision topic",
] as const;

type RecordKind = (typeof RECORD_KINDS)[number];

interface SearchResult {
  id: string;
  kind: RecordKind;
  title: string;
  subtitle: string;
  snippet?: string;
  path: string;
  subjectId?: string | null;
}

interface SearchData {
  assignments: Assignment[];
  resources: Resource[];
  certs: Certificate[];
  goals: AcademicGoal[];
  notes: Note[];
  tests: TestResult[];
  feedback: TeacherFeedback[];
  revision: RevisionTopic[];
}

const EMPTY_DATA: SearchData = {
  assignments: [],
  resources: [],
  certs: [],
  goals: [],
  notes: [],
  tests: [],
  feedback: [],
  revision: [],
};

const KIND_ICONS: Record<RecordKind, LucideIcon> = {
  Subject: BookOpen,
  Assignment: Briefcase,
  "Test result": ClipboardList,
  Resource: FolderOpen,
  Certificate: Award,
  Goal: Target,
  Note: FileText,
  "Teacher feedback": MessageSquare,
  "Revision topic": ListChecks,
};

const RECENT_KEY = "scholaros-recent-searches";
const MAX_RECENT = 6;
const MAX_RESULTS = 80;

function loadRecent(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === "string").slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

function saveRecent(values: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(values));
  } catch {
    /* localStorage may be unavailable; recents are a convenience only. */
  }
}

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Could not load your local records.";
}

/** Build a short preview around the matched term so results are scannable. */
function snippet(text: string | null | undefined, query: string): string | undefined {
  if (!text) return undefined;
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return undefined;
  const index = clean.toLowerCase().indexOf(query);
  if (index < 0) return clean.length > 120 ? `${clean.slice(0, 120)}…` : clean;
  const start = Math.max(0, index - 40);
  const end = Math.min(clean.length, index + query.length + 80);
  return `${start > 0 ? "…" : ""}${clean.slice(start, end)}${end < clean.length ? "…" : ""}`;
}

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<RecordKind | "all">("all");
  const [subjectId, setSubjectId] = useState("all");
  const [recent, setRecent] = useState<string[]>(loadRecent);
  const [data, setData] = useState<SearchData>(EMPTY_DATA);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [assignments, resources, certs, goals, notes, tests, feedback, revision] = await Promise.all([
        db.listAllAssignments(),
        db.listAllResources(),
        db.listAllCertificates(),
        db.listAllAcademicGoals(),
        db.listAllNotes(),
        db.listAllTestResults(),
        db.listAllTeacherFeedback(),
        db.listAllRevisionTopics(),
      ]);
      setData({ assignments, resources, certs, goals, notes, tests, feedback, revision });
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setKind("all");
    setSubjectId("all");
    setActive(0);
    setRecent(loadRecent());
    void loadRecords();
  }, [open, loadRecords]);

  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const subjectName = useCallback(
    (id?: string | null) => (id ? subjectMap[id]?.name ?? "" : ""),
    [subjectMap],
  );

  const q = query.trim().toLowerCase();

  const results = useMemo<SearchResult[]>(() => {
    if (!q) return [];
    const out: SearchResult[] = [];
    const add = (
      result: Omit<SearchResult, "id"> & { id: string },
      haystack: string,
    ) => {
      if (haystack.toLowerCase().includes(q)) out.push(result);
    };

    for (const subject of subjects) {
      add(
        {
          id: subject.id,
          kind: "Subject",
          title: subject.name,
          subtitle: subject.teacher || subject.academicLevel || "Subject workspace",
          snippet: snippet(subject.description, q),
          path: `/subjects/${subject.id}`,
          subjectId: subject.id,
        },
        `${subject.name} ${subject.description ?? ""} ${subject.teacher ?? ""} ${subject.academicLevel ?? ""} ${subject.customTags ?? ""}`,
      );
    }
    for (const item of data.assignments) {
      add(
        {
          id: item.id,
          kind: "Assignment",
          title: item.title,
          subtitle: subjectName(item.subjectId) || "Assignment",
          snippet: snippet(item.notes || item.description, q),
          path: `/subjects/${item.subjectId}?tab=assignments`,
          subjectId: item.subjectId,
        },
        `${item.title} ${item.description ?? ""} ${item.notes ?? ""} ${subjectName(item.subjectId)}`,
      );
    }
    for (const item of data.tests) {
      add(
        {
          id: item.id,
          kind: "Test result",
          title: item.name,
          subtitle: subjectName(item.subjectId) || "Test result",
          snippet: snippet(item.teacherComments || item.personalReflection, q),
          path: `/subjects/${item.subjectId}?tab=test-results`,
          subjectId: item.subjectId,
        },
        `${item.name} ${item.assessmentType ?? ""} ${item.grade ?? ""} ${item.teacherComments ?? ""} ${item.personalReflection ?? ""} ${subjectName(item.subjectId)}`,
      );
    }
    for (const item of data.resources) {
      add(
        {
          id: item.id,
          kind: "Resource",
          title: item.title,
          subtitle: subjectName(item.subjectId) || "Resource",
          snippet: snippet(item.description || item.personalComments, q),
          path: `/subjects/${item.subjectId}?tab=resources`,
          subjectId: item.subjectId,
        },
        `${item.title} ${item.description ?? ""} ${item.url ?? ""} ${item.personalComments ?? ""} ${item.tags.join(" ")} ${subjectName(item.subjectId)}`,
      );
    }
    for (const item of data.certs) {
      add(
        {
          id: item.id,
          kind: "Certificate",
          title: item.title,
          subtitle: subjectName(item.subjectId) || item.issuingOrganization || "Achievement",
          snippet: snippet(item.description, q),
          path: item.subjectId ? `/subjects/${item.subjectId}?tab=certificates` : "/portfolio",
          subjectId: item.subjectId,
        },
        `${item.title} ${item.issuingOrganization ?? ""} ${item.description ?? ""} ${item.achievementCategory ?? ""} ${subjectName(item.subjectId)}`,
      );
    }
    for (const item of data.goals) {
      add(
        {
          id: item.id,
          kind: "Goal",
          title: item.title,
          subtitle: subjectName(item.subjectId) || "Goal",
          snippet: snippet(item.description, q),
          path: `/subjects/${item.subjectId}?tab=goals`,
          subjectId: item.subjectId,
        },
        `${item.title} ${item.description ?? ""} ${item.category ?? ""} ${subjectName(item.subjectId)}`,
      );
    }
    for (const item of data.notes) {
      add(
        {
          id: item.id,
          kind: "Note",
          title: item.title,
          subtitle: subjectName(item.subjectId) || "Note",
          snippet: snippet(item.content, q),
          path: `/subjects/${item.subjectId}?tab=notes`,
          subjectId: item.subjectId,
        },
        `${item.title} ${item.content} ${item.tags.join(" ")} ${subjectName(item.subjectId)}`,
      );
    }
    for (const item of data.feedback) {
      add(
        {
          id: item.id,
          kind: "Teacher feedback",
          title: item.title,
          subtitle: subjectName(item.subjectId) || item.teacherName || "Teacher feedback",
          snippet: snippet(item.content, q),
          path: `/subjects/${item.subjectId}?tab=feedback`,
          subjectId: item.subjectId,
        },
        `${item.title} ${item.content} ${item.teacherName ?? ""} ${item.improvementSuggestions ?? ""} ${item.personalResponse ?? ""} ${item.category ?? ""} ${subjectName(item.subjectId)}`,
      );
    }
    for (const item of data.revision) {
      add(
        {
          id: item.id,
          kind: "Revision topic",
          title: item.title,
          subtitle: subjectName(item.subjectId) || "Revision topic",
          snippet: snippet(item.description || item.checklist.map((entry) => entry.text).join(" · "), q),
          path: `/subjects/${item.subjectId}?tab=revision`,
          subjectId: item.subjectId,
        },
        `${item.title} ${item.description ?? ""} ${item.checklist.map((entry) => entry.text).join(" ")} ${subjectName(item.subjectId)}`,
      );
    }
    return out;
  }, [q, subjects, data, subjectName]);

  const filtered = useMemo(
    () =>
      results.filter(
        (result) =>
          (kind === "all" || result.kind === kind) &&
          (subjectId === "all" || result.subjectId === subjectId),
      ),
    [results, kind, subjectId],
  );

  const groups = useMemo(() => {
    const map = new Map<RecordKind, SearchResult[]>();
    let remaining = MAX_RESULTS;
    for (const recordKind of RECORD_KINDS) {
      if (remaining <= 0) break;
      const items = filtered.filter((result) => result.kind === recordKind).slice(0, remaining);
      if (items.length > 0) {
        map.set(recordKind, items);
        remaining -= items.length;
      }
    }
    return Array.from(map.entries());
  }, [filtered]);

  const flat = useMemo(() => groups.flatMap(([, items]) => items), [groups]);
  const truncated = filtered.length > MAX_RESULTS;
  const resultIndex = useMemo(() => new Map(flat.map((result, index) => [result, index])), [flat]);

  useEffect(() => { setActive(0); }, [q, kind, subjectId]);
  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLElement>(`[data-result-index="${active}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const commitRecent = (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    const next = [trimmed, ...recent.filter((value) => value.toLowerCase() !== trimmed.toLowerCase())].slice(0, MAX_RECENT);
    setRecent(next);
    saveRecent(next);
  };

  const openResult = (result: SearchResult) => {
    commitRecent(query);
    onClose();
    navigate(result.path);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    // Let native selects handle their own arrow/enter keys.
    if ((event.target as HTMLElement).tagName === "SELECT") return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (flat.length) setActive((index) => Math.min(flat.length - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (flat.length) setActive((index) => Math.max(0, index - 1));
    } else if (event.key === "Enter") {
      const result = flat[active];
      if (result) {
        event.preventDefault();
        openResult(result);
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Search"
      description="Search every local record. Use ↑ ↓ to move and Enter to open the highlighted result."
      wide
    >
      <div className="space-y-4" onKeyDown={onKeyDown}>
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint" />
          <Input
            className="pl-9"
            placeholder="Search subjects, notes, assignments, tests, resources..."
            aria-label="Search all records"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        {q && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select
              value={kind}
              onChange={(event) => setKind(event.target.value as RecordKind | "all")}
              aria-label="Filter by record type"
              className="sm:w-48"
            >
              <option value="all">All record types</option>
              {RECORD_KINDS.map((recordKind) => (
                <option key={recordKind} value={recordKind}>{recordKind}</option>
              ))}
            </Select>
            <Select
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
              aria-label="Filter by subject"
              className="sm:w-56"
            >
              <option value="all">All subjects</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>{subject.name}</option>
              ))}
            </Select>
            <span className="text-xs text-text-faint sm:ml-auto">
              {filtered.length} result{filtered.length === 1 ? "" : "s"}
            </span>
          </div>
        )}

        {loading ? (
          <p className="text-sm text-text-muted">Loading local records...</p>
        ) : loadError ? (
          <div className="rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{loadError}</div>
        ) : !q ? (
          <div className="space-y-3">
            <p className="text-sm text-text-muted">
              Type to search across subjects, notes, assignments, test results, resources, certificates, goals, teacher feedback, and revision topics.
            </p>
            {recent.length > 0 && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-faint">
                    <Clock size={12} /> Recent searches
                  </p>
                  <button
                    type="button"
                    className="text-xs text-text-muted hover:text-text hover:underline"
                    onClick={() => { setRecent([]); saveRecent([]); }}
                  >
                    Clear
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {recent.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-text-muted hover:bg-surface-hover hover:text-text"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="rounded-md border border-dashed border-border bg-bg-subtle/50 px-3 py-2 text-xs text-text-faint">
              Tip: press Ctrl + K anywhere to open search, then use ↑ ↓ and Enter to jump straight to a record.
            </div>
          </div>
        ) : flat.length === 0 ? (
          <div className="rounded-md border border-dashed border-border bg-bg-subtle/50 px-4 py-6 text-center">
            <p className="text-sm font-medium text-text">No matching records</p>
            <p className="mt-1 text-sm text-text-muted">Try a different term, record type, or subject filter.</p>
          </div>
        ) : (
          <div ref={listRef} className="max-h-[55vh] space-y-3 overflow-y-auto pr-1">
            {groups.map(([recordKind, items]) => {
              const Icon = KIND_ICONS[recordKind];
              return (
                <div key={recordKind}>
                  <p className="mb-1 flex items-center gap-1.5 px-1 text-[11px] font-medium uppercase tracking-wider text-text-faint">
                    <Icon size={12} /> {recordKind} <span className="text-text-faint/70">({items.length})</span>
                  </p>
                  <div className="space-y-0.5">
                    {items.map((result) => {
                      const index = resultIndex.get(result) ?? 0;
                      return (
                        <button
                          key={`${result.kind}-${result.id}`}
                          type="button"
                          data-result-index={index}
                          onMouseEnter={() => setActive(index)}
                          onClick={() => openResult(result)}
                          className={cn(
                            "flex w-full items-start gap-3 rounded-md px-3 py-2 text-left transition-colors",
                            index === active ? "bg-primary-soft/70" : "hover:bg-surface-hover",
                          )}
                        >
                          <Icon size={15} className="mt-0.5 shrink-0 text-text-muted" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-text">{result.title}</p>
                            <p className="truncate text-xs text-text-muted">
                              {result.kind}{result.subtitle ? ` · ${result.subtitle}` : ""}
                            </p>
                            {result.snippet && <p className="mt-0.5 line-clamp-1 text-xs text-text-faint">{result.snippet}</p>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {truncated && (
              <p className="px-1 pt-1 text-xs text-text-faint">Showing the first {MAX_RESULTS} results. Refine your search to narrow it down.</p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
