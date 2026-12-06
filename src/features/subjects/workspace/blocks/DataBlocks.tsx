import { useMemo } from "react";
import {
  Award,
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FlaskConical,
  FolderOpen,
  History,
  MessageSquare,
  Pin,
  StickyNote,
  Target,
  TrendingUp,
} from "lucide-react";
import { Badge } from "../../../../components/ui/Badge";
import { db } from "../../../../lib/tauri/database";
import { subjectColorVar } from "../../../../lib/subjects";
import { cn } from "../../../../lib/utils";
import type { Assignment, Subject, WorkspaceBlock } from "../../../../types/database";
import {
  parseAssignmentsConfig,
  parseCountConfig,
  parseFeedbackConfig,
  parseGoalsConfig,
  parseNotesConfig,
  parseResourcesConfig,
  parseRevisionConfig,
  parseTestResultsConfig,
  parseUpcomingDeadlinesConfig,
} from "./config";
import {
  BlockEmpty,
  BlockError,
  BlockLoading,
  formatRelativeDateTime,
  formatShortDate,
  isSafeExternalUrl,
  percentOf,
  truncate,
  useBlockData,
} from "./helpers";

interface DataBlockProps {
  subject: Subject;
  block: WorkspaceBlock;
}

const RESOURCE_CATEGORIES = ["link", "pdf", "image", "document", "presentation", "note", "other"] as const;

function localTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDaysIso(base: string, days: number): string {
  const date = new Date(`${base}T00:00:00`);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function StatTile({ label, value, icon: Icon, accent }: { label: string; value: string | number; icon: typeof BookOpen; accent?: string | null }) {
  return (
    <div className="rounded-lg border border-border bg-bg-subtle/60 p-3">
      <div className="flex items-center gap-2">
        <span className="subject-tint rounded-md border p-1.5" style={subjectColorVar(accent)}><Icon size={14} /></span>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold leading-tight text-text">{value}</p>
          <p className="truncate text-xs text-text-muted">{label}</p>
        </div>
      </div>
    </div>
  );
}

export function OverviewBlock({ subject }: DataBlockProps) {
  const { data, loading, error } = useBlockData(
    async () => {
      const [notes, tests, assignments, resources, goals] = await Promise.all([
        db.listNotes(subject.id),
        db.listTestResults(subject.id),
        db.listAssignments(subject.id),
        db.listResources(subject.id),
        db.listAcademicGoals(subject.id),
      ]);
      return { notes: notes.length, tests: tests.length, assignments: assignments.length, resources: resources.length, goals: goals.length };
    },
    [subject.id],
  );

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        <StatTile label="Notes" value={data.notes} icon={BookOpen} accent={subject.color} />
        <StatTile label="Test results" value={data.tests} icon={FlaskConical} accent={subject.color} />
        <StatTile label="Assignments" value={data.assignments} icon={Briefcase} accent={subject.color} />
        <StatTile label="Resources" value={data.resources} icon={FolderOpen} accent={subject.color} />
        <StatTile label="Goals" value={data.goals} icon={Target} accent={subject.color} />
      </div>
      <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="text-xs text-text-muted">Teacher</dt><dd className="text-text">{subject.teacher || "Not assigned"}</dd></div>
        <div><dt className="text-xs text-text-muted">Academic level</dt><dd className="text-text">{subject.academicLevel || "Not specified"}</dd></div>
        <div><dt className="text-xs text-text-muted">Start date</dt><dd className="text-text">{subject.startDate ? formatShortDate(subject.startDate) : "Not set"}</dd></div>
        <div><dt className="text-xs text-text-muted">Custom tags</dt><dd className="text-text">{subject.customTags || "None"}</dd></div>
      </dl>
    </div>
  );
}

function NotesList({ subjectId, block, pinnedOnly }: { subjectId: string; block: WorkspaceBlock; pinnedOnly?: boolean }) {
  const config = pinnedOnly
    ? { count: parseCountConfig(block.configuration, 4).count, sort: "updated" as const, pinnedOnly: true }
    : parseNotesConfig(block.configuration);
  const { data, loading, error } = useBlockData(() => db.listNotes(subjectId), [subjectId, config.count, config.sort, config.pinnedOnly]);

  const notes = useMemo(() => {
    if (!data) return [];
    const filtered = config.pinnedOnly ? data.filter((note) => note.isPinned) : data;
    const sorted = [...filtered].sort((a, b) => {
      if (config.sort === "title") return a.title.localeCompare(b.title);
      if (config.sort === "created") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    return sorted.slice(0, config.count);
  }, [data, config.count, config.sort, config.pinnedOnly]);

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (notes.length === 0) {
    return <BlockEmpty icon={pinnedOnly ? Pin : StickyNote} title={pinnedOnly ? "No pinned notes" : "No notes yet"} description={pinnedOnly ? "Pin a note from the Notes section to feature it here." : "Add notes to build out this subject workspace."} compact />;
  }

  return (
    <ul className="space-y-2">
      {notes.map((note) => (
        <li key={note.id} className="rounded-md border border-border bg-bg-subtle/40 px-3 py-2">
          <div className="flex items-start gap-2">
            {note.isPinned && <Pin size={13} className="mt-1 shrink-0 text-primary" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-text">{note.title}</p>
              <p className="mt-0.5 text-xs text-text-muted">{truncate(note.content || "No content", 110)}</p>
              <p className="mt-1 text-[11px] text-text-faint">Updated {formatShortDate(note.updatedAt)}</p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function NotesBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  return <NotesList subjectId={subjectId} block={block} />;
}

export function PinnedNotesBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  return <NotesList subjectId={subjectId} block={block} pinnedOnly />;
}

export function TestResultsBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  const config = parseTestResultsConfig(block.configuration);
  const { data, loading, error } = useBlockData(() => db.listTestResults(subjectId), [subjectId, config.count, config.sort]);

  const results = useMemo(() => {
    if (!data) return [];
    const sorted = [...data].sort((a, b) => {
      const dateA = a.testDate ? new Date(`${a.testDate}T00:00:00`).getTime() : 0;
      const dateB = b.testDate ? new Date(`${b.testDate}T00:00:00`).getTime() : 0;
      return config.sort === "recent" ? dateB - dateA : dateA - dateB;
    });
    return sorted.slice(0, config.count);
  }, [data, config.count, config.sort]);

  const percentages = useMemo(() => (data ?? []).map((result) => percentOf(result.score, result.maxScore, result.percentage)).filter((value): value is number => value != null), [data]);

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (!data || data.length === 0) {
    return <BlockEmpty icon={FlaskConical} title="No test results" description="Record assessments to track performance here." compact />;
  }

  const average = percentages.length > 0 ? percentages.reduce((total, value) => total + value, 0) / percentages.length : null;
  const best = percentages.length > 0 ? Math.max(...percentages) : null;

  return (
    <div className="space-y-3">
      {config.showSummary && (
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-md border border-border bg-bg-subtle/60 px-2 py-1.5"><p className="text-[11px] text-text-muted">Average</p><p className="text-sm font-semibold text-text">{average != null ? `${average.toFixed(1)}%` : "—"}</p></div>
          <div className="rounded-md border border-border bg-bg-subtle/60 px-2 py-1.5"><p className="text-[11px] text-text-muted">Best</p><p className="text-sm font-semibold text-text">{best != null ? `${best.toFixed(1)}%` : "—"}</p></div>
          <div className="rounded-md border border-border bg-bg-subtle/60 px-2 py-1.5"><p className="text-[11px] text-text-muted">Recorded</p><p className="text-sm font-semibold text-text">{data.length}</p></div>
        </div>
      )}
      <ul className="divide-y divide-border">
        {results.map((result) => {
          const percentage = percentOf(result.score, result.maxScore, result.percentage);
          return (
            <li key={result.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-text">{result.name}</p>
                <p className="text-xs text-text-muted">{result.testDate ? formatShortDate(result.testDate) : "No date"}{result.assessmentType ? ` · ${result.assessmentType}` : ""}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-medium text-text">{percentage != null ? `${percentage.toFixed(1)}%` : "—"}</span>
                {result.grade && <Badge tone="primary">{result.grade}</Badge>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AssignmentsBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  const config = parseAssignmentsConfig(block.configuration);
  const { data, loading, error } = useBlockData(() => db.listAssignments(subjectId), [subjectId, config.count, config.filter, config.priority]);

  const assignments = useMemo(() => {
    if (!data) return [];
    const today = localTodayIso();
    return data
      .filter((assignment) => {
        if (config.filter === "completed" && assignment.status !== "completed") return false;
        if (config.filter === "upcoming" && (assignment.status === "completed" || (assignment.dueDate != null && assignment.dueDate < today))) return false;
        if (config.priority !== "all" && assignment.priority !== config.priority) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.dueDate == null && b.dueDate == null) return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        if (a.dueDate == null) return 1;
        if (b.dueDate == null) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      })
      .slice(0, config.count);
  }, [data, config.count, config.filter, config.priority]);

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (assignments.length === 0) {
    const title = config.filter === "completed" ? "No completed assignments" : config.filter === "upcoming" ? "Nothing due soon" : "No assignments yet";
    return <BlockEmpty icon={Briefcase} title={title} description="Manage assignments in the Assignments section." compact />;
  }

  return <AssignmentRows assignments={assignments} />;
}

function AssignmentRows({ assignments }: { assignments: Assignment[] }) {
  const today = localTodayIso();
  const tone = { not_started: "default", in_progress: "primary", completed: "success" } as const;
  const label = { not_started: "Not started", in_progress: "In progress", completed: "Completed" } as const;
  return (
    <ul className="divide-y divide-border">
      {assignments.map((assignment) => {
        const overdue = assignment.status !== "completed" && assignment.dueDate != null && assignment.dueDate < today;
        return (
          <li key={assignment.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-text">{assignment.title}</p>
              <p className={cn("text-xs", overdue ? "text-danger" : "text-text-muted")}>{assignment.dueDate ? `Due ${formatShortDate(assignment.dueDate)}` : "No due date"} · {assignment.priority} priority</p>
            </div>
            <Badge tone={tone[assignment.status]}>{label[assignment.status]}</Badge>
          </li>
        );
      })}
    </ul>
  );
}

export function ResourcesBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  const config = parseResourcesConfig(block.configuration);
  const { data, loading, error } = useBlockData(() => db.listResources(subjectId), [subjectId, config.count, config.view, config.categories.join("|")]);

  const resources = useMemo(() => {
    if (!data) return [];
    return data
      .filter((resource) => config.categories.length === 0 || config.categories.includes(resource.resourceType))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, config.count);
  }, [data, config.count, config.categories]);

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (resources.length === 0) {
    return <BlockEmpty icon={FolderOpen} title="No resources" description="Save links and study materials in the Resources section." compact />;
  }

  return (
    <ul className={cn(config.view === "grid" ? "grid gap-2 sm:grid-cols-2" : "space-y-2")}>
      {resources.map((resource) => {
        const canOpen = !!resource.url && isSafeExternalUrl(resource.url);
        return (
          <li key={resource.id} className="rounded-md border border-border bg-bg-subtle/40 px-3 py-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-text">{resource.title}</p>
                <p className="text-xs capitalize text-text-muted">{resource.resourceType}{resource.description ? ` · ${truncate(resource.description, 70)}` : ""}</p>
              </div>
              {canOpen && (
                <a href={resource.url ?? "#"} target="_blank" rel="noreferrer" className="shrink-0 rounded p-1 text-text-muted hover:bg-bg-muted hover:text-text" aria-label={`Open ${resource.title}`}>
                  <ExternalLink size={14} />
                </a>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function FeedbackBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  const config = parseFeedbackConfig(block.configuration);
  const { data, loading, error } = useBlockData(() => db.listTeacherFeedback(subjectId), [subjectId, config.count, config.filter]);

  const feedback = useMemo(() => {
    if (!data) return [];
    return data
      .filter((item) => config.filter === "all" || (config.filter === "reviewed" ? item.reviewed : !item.reviewed))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, config.count);
  }, [data, config.count, config.filter]);

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (feedback.length === 0) return <BlockEmpty icon={MessageSquare} title="No feedback" description="Record teacher feedback in the Feedback section." compact />;

  return (
    <ul className="space-y-2">
      {feedback.map((item) => (
        <li key={item.id} className="rounded-md border border-border bg-bg-subtle/40 px-3 py-2">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-sm font-medium text-text">{item.title}</p>
            {item.reviewed && <Badge tone="success">Reviewed</Badge>}
          </div>
          <p className="text-xs text-text-muted">{item.teacherName || "Teacher"}{item.dateReceived ? ` · ${formatShortDate(item.dateReceived)}` : ""}</p>
          <p className="mt-1 text-xs text-text-muted">{truncate(item.content, 120)}</p>
        </li>
      ))}
    </ul>
  );
}

export function CertificatesBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  const config = parseCountConfig(block.configuration, 4);
  const { data, loading, error } = useBlockData(() => db.listCertificates(subjectId), [subjectId, config.count]);

  const certificates = useMemo(() => (data ?? []).slice(0, config.count), [data, config.count]);

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (certificates.length === 0) return <BlockEmpty icon={Award} title="No certificates" description="Add achievements in the Certificates section." compact />;

  return (
    <ul className="space-y-2">
      {certificates.map((certificate) => (
        <li key={certificate.id} className="flex items-start gap-2 rounded-md border border-border bg-bg-subtle/40 px-3 py-2">
          <Award size={15} className="mt-0.5 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-text">{certificate.title}</p>
            <p className="text-xs text-text-muted">{certificate.issuingOrganization || "Organization"}{certificate.dateReceived ? ` · ${formatShortDate(certificate.dateReceived)}` : ""}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function RevisionBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  const config = parseRevisionConfig(block.configuration);
  const { data, loading, error } = useBlockData(() => db.listRevisionTopics(subjectId), [subjectId, config.count, config.includeCompleted]);

  const topics = useMemo(() => {
    if (!data) return [];
    return data
      .filter((topic) => config.includeCompleted || !topic.completed)
      .sort((a, b) => Number(a.completed) - Number(b.completed) || a.title.localeCompare(b.title))
      .slice(0, config.count);
  }, [data, config.count, config.includeCompleted]);

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (topics.length === 0) return <BlockEmpty icon={CheckCircle2} title="No revision topics" description="Add topics in the Revision section." compact />;

  return (
    <ul className="space-y-1.5">
      {topics.map((topic) => (
        <li key={topic.id} className="flex items-start gap-2 text-sm">
          {topic.completed ? <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-success" /> : <Circle size={15} className="mt-0.5 shrink-0 text-text-muted" />}
          <div className="min-w-0">
            <p className={cn("truncate", topic.completed ? "text-text-muted line-through" : "text-text")}>{topic.title}</p>
            {topic.description && <p className="truncate text-xs text-text-muted">{topic.description}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function GoalsBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  const config = parseGoalsConfig(block.configuration);
  const { data, loading, error } = useBlockData(() => db.listAcademicGoals(subjectId), [subjectId, config.count, config.includeCompleted]);

  const goals = useMemo(() => {
    if (!data) return [];
    return data
      .filter((goal) => config.includeCompleted || !goal.completed)
      .sort((a, b) => Number(a.completed) - Number(b.completed) || (a.targetDate ?? "9999").localeCompare(b.targetDate ?? "9999"))
      .slice(0, config.count);
  }, [data, config.count, config.includeCompleted]);

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (goals.length === 0) return <BlockEmpty icon={Target} title="No goals" description="Set goals in the Goals section." compact />;

  return (
    <ul className="space-y-2">
      {goals.map((goal) => (
        <li key={goal.id} className="rounded-md border border-border bg-bg-subtle/40 px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <p className={cn("truncate text-sm font-medium", goal.completed ? "text-text-muted line-through" : "text-text")}>{goal.title}</p>
            <Badge tone={goal.completed ? "success" : "default"}>{goal.completed ? "Done" : "Active"}</Badge>
          </div>
          <p className="text-xs text-text-muted">{goal.targetDate ? `Target ${formatShortDate(goal.targetDate)}` : "No target date"}{goal.progress != null ? ` · ${goal.progress}%` : ""}</p>
          {goal.progress != null && (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg-muted">
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.min(100, Math.max(0, goal.progress))}%` }} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ActivityBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  const config = parseCountConfig(block.configuration, 6);
  const { data, loading, error } = useBlockData(() => db.listSubjectActivity(subjectId, config.count), [subjectId, config.count]);

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (!data || data.length === 0) return <BlockEmpty icon={History} title="No activity yet" description="Subject activity will appear here as records are created." compact />;

  return (
    <ul className="space-y-2">
      {data.slice(0, config.count).map((activity) => (
        <li key={activity.id} className="flex items-start gap-2 text-sm">
          <Clock size={14} className="mt-0.5 shrink-0 text-text-muted" />
          <div className="min-w-0">
            <p className="truncate font-medium text-text">{activity.title}</p>
            <p className="text-xs text-text-muted">{activity.action} · {formatRelativeDateTime(activity.createdAt)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function UpcomingDeadlinesBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  const config = parseUpcomingDeadlinesConfig(block.configuration);
  const { data, loading, error } = useBlockData(() => db.listAssignments(subjectId), [subjectId, config.count, config.daysAhead, config.includeOverdue]);

  const assignments = useMemo(() => {
    if (!data) return [];
    const today = localTodayIso();
    const cutoff = addDaysIso(today, config.daysAhead);
    return data
      .filter((assignment) => {
        if (assignment.status === "completed" || !assignment.dueDate) return false;
        if (assignment.dueDate < today) return config.includeOverdue;
        return assignment.dueDate <= cutoff;
      })
      .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
      .slice(0, config.count);
  }, [data, config.count, config.daysAhead, config.includeOverdue]);

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (assignments.length === 0) return <BlockEmpty icon={CalendarClock} title="No upcoming deadlines" description={`Nothing is due in the next ${config.daysAhead} days.`} compact />;

  return <AssignmentRows assignments={assignments} />;
}

export function PerformanceSummaryBlock({ subjectId, block }: { subjectId: string; block: WorkspaceBlock }) {
  const config = parseCountConfig(block.configuration, 5);
  const { data, loading, error } = useBlockData(() => db.listTestResults(subjectId), [subjectId, config.count]);

  const results = useMemo(() => (data ?? []).slice(0, config.count), [data, config.count]);

  const stats = useMemo(() => {
    const percentages = (data ?? []).map((result) => percentOf(result.score, result.maxScore, result.percentage)).filter((value): value is number => value != null);
    if (percentages.length === 0) return null;
    return {
      average: percentages.reduce((total, value) => total + value, 0) / percentages.length,
      best: Math.max(...percentages),
      lowest: Math.min(...percentages),
    };
  }, [data]);

  if (loading) return <BlockLoading />;
  if (error) return <BlockError message={error} />;
  if (!stats) return <BlockEmpty icon={TrendingUp} title="No performance data" description="Add scored test results to see a performance summary." compact />;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-md border border-border bg-bg-subtle/60 px-2 py-1.5"><p className="text-[11px] text-text-muted">Average</p><p className="text-sm font-semibold text-text">{stats.average.toFixed(1)}%</p></div>
        <div className="rounded-md border border-border bg-bg-subtle/60 px-2 py-1.5"><p className="text-[11px] text-text-muted">Best</p><p className="text-sm font-semibold text-success">{stats.best.toFixed(1)}%</p></div>
        <div className="rounded-md border border-border bg-bg-subtle/60 px-2 py-1.5"><p className="text-[11px] text-text-muted">Lowest</p><p className="text-sm font-semibold text-text">{stats.lowest.toFixed(1)}%</p></div>
      </div>
      <ul className="space-y-2">
        {results.map((result) => {
          const percentage = percentOf(result.score, result.maxScore, result.percentage);
          if (percentage == null) return null;
          return (
            <li key={result.id}>
              <div className="mb-1 flex items-center justify-between gap-2 text-xs"><span className="truncate text-text-muted">{result.name}</span><span className="font-medium text-text">{percentage.toFixed(1)}%</span></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }} /></div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Keep the resource category list referenced by the settings UI in one place.
export { RESOURCE_CATEGORIES };
