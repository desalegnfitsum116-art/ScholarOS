import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  FlaskConical,
  FolderOpen,
  GraduationCap,
  History,
  MessageSquare,
  Pin,
  Plus,
  StickyNote,
  Target,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { SubjectAvatar, SubjectDot } from "../../../components/ui/SubjectAvatar";
import { db } from "../../../lib/tauri/database";
import { subjectColorVar } from "../../../lib/subjects";
import { cn } from "../../../lib/utils";
import { useSubjectStore } from "../../../stores/subjectStore";
import type { DashboardWidget, Subject, TestResult } from "../../../types/database";
import {
  parseAcademicGoalsConfig,
  parseMySubjectsConfig,
  parsePerformanceOverviewConfig,
  parsePinnedNotesConfig,
  parseQuickActionsConfig,
  parseRecentActivityConfig,
  parseUpcomingDeadlinesConfig,
  type QuickActionKey,
  type WidgetConfigMap,
} from "./config";
import {
  addDaysIso,
  formatRelativeDateTime,
  formatShortDate,
  localTodayIso,
  percentOf,
  truncate,
  useWidgetData,
  WidgetEmpty,
  WidgetError,
  WidgetLoading,
} from "./helpers";

interface WidgetContentProps {
  widget: DashboardWidget;
  onQuickAction: (action: QuickActionKey) => void;
}

function isFavoriteSubject(subject: Subject): boolean {
  return (subject as Subject & { isFavorite?: boolean }).isFavorite === true;
}

export function WidgetContent({ widget, onQuickAction }: WidgetContentProps) {
  switch (widget.widgetType) {
    case "my_subjects": return <MySubjectsWidget widget={widget} />;
    case "upcoming_deadlines": return <UpcomingDeadlinesWidget widget={widget} />;
    case "recent_activity": return <RecentActivityWidget widget={widget} />;
    case "academic_goals": return <AcademicGoalsWidget widget={widget} />;
    case "pinned_notes": return <PinnedNotesWidget widget={widget} />;
    case "performance_overview": return <PerformanceOverviewWidget widget={widget} />;
    case "quick_actions": return <QuickActionsWidget widget={widget} onQuickAction={onQuickAction} />;
    default: return null;
  }
}

function MySubjectsWidget({ widget }: { widget: DashboardWidget }) {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const config = parseMySubjectsConfig(widget.configuration);

  const shown = useMemo(() => {
    let filtered = subjects;
    if (config.mode === "favorites") filtered = subjects.filter(isFavoriteSubject);
    if (config.mode === "selected") {
      const selected = new Set(config.subjectIds);
      filtered = subjects.filter((subject) => selected.has(subject.id));
    }
    return filtered.slice(0, config.count);
  }, [subjects, config.mode, config.subjectIds, config.count]);

  if (subjects.length === 0) {
    return (
      <WidgetEmpty
        icon={BookOpen}
        title="No subjects yet"
        description="Create your first subject to start building your academic workspace."
        action={<Button variant="primary" size="sm" onClick={() => navigate("/subjects")}><Plus size={14} /> Add subject</Button>}
        compact
      />
    );
  }

  if (shown.length === 0) {
    return (
      <WidgetEmpty
        icon={BookOpen}
        title="No subjects match this widget"
        description={config.mode === "favorites" ? "Mark subjects as favorites to feature them here." : "Choose different subjects in the widget settings."}
        action={<Button variant="secondary" size="sm" onClick={() => navigate("/subjects")}>View subjects</Button>}
        compact
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {shown.map((subject) => (
          <button
            key={subject.id}
            type="button"
            onClick={() => navigate(`/subjects/${subject.id}`)}
            className="group flex min-w-0 items-center gap-3 rounded-lg border border-border bg-bg-subtle/30 p-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <SubjectAvatar icon={subject.icon} color={subject.color} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-text group-hover:text-primary">{subject.name}</p>
              {config.showDetails && (
                <p className="truncate text-xs text-text-muted">{subject.teacher || subject.academicLevel || "Open workspace"}</p>
              )}
            </div>
          </button>
        ))}
      </div>
      <button type="button" onClick={() => navigate("/subjects")} className="text-xs font-medium text-primary hover:underline">
        View all subjects
      </button>
    </div>
  );
}

function UpcomingDeadlinesWidget({ widget }: { widget: DashboardWidget }) {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const config = parseUpcomingDeadlinesConfig(widget.configuration);
  const { data, loading, error } = useWidgetData(() => db.listAllAssignments(), []);
  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((subject) => [subject.id, subject])), [subjects]);

  const deadlines = useMemo(() => {
    if (!data) return [];
    const today = localTodayIso();
    const cutoff = config.range === "all" ? null : addDaysIso(today, Number(config.range));
    return data
      .filter((assignment) => assignment.status !== "completed" && !!assignment.dueDate)
      .filter((assignment) => {
        const due = assignment.dueDate as string;
        if (!config.includeOverdue && due < today) return false;
        if (cutoff && due > cutoff) return false;
        return true;
      })
      .sort((a, b) => (a.dueDate as string).localeCompare(b.dueDate as string))
      .slice(0, config.count);
  }, [data, config.range, config.count, config.includeOverdue]);

  if (loading) return <WidgetLoading />;
  if (error) return <WidgetError message={error} />;
  if (deadlines.length === 0) {
    return (
      <WidgetEmpty
        icon={CalendarClock}
        title="No upcoming deadlines"
        description="Assignments with due dates will appear here as they are added."
        action={<Button variant="secondary" size="sm" onClick={() => navigate("/assignments")}>View assignments</Button>}
        compact
      />
    );
  }

  return (
    <ul className="space-y-2">
      {deadlines.map((assignment) => {
        const subject = subjectMap[assignment.subjectId];
        const overdue = !!assignment.dueDate && assignment.dueDate < localTodayIso();
        return (
          <li key={assignment.id}>
            <button
              type="button"
              onClick={() => navigate(`/subjects/${assignment.subjectId}?tab=assignments`)}
              className="flex w-full items-center gap-3 rounded-md border border-border bg-bg-subtle/40 px-3 py-2 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <SubjectDot color={subject?.color} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-text">{assignment.title}</p>
                <p className="truncate text-xs text-text-muted">{subject?.name || "Unknown subject"}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className={overdue ? "text-xs font-medium text-danger" : "text-xs text-text-muted"}>{formatShortDate(assignment.dueDate)}</p>
                {overdue && <Badge tone="danger">Overdue</Badge>}
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const ACTIVITY_ICONS: Record<string, LucideIcon> = {
  subject: BookOpen,
  note: StickyNote,
  assignment: ClipboardList,
  test_result: FlaskConical,
  resource: FolderOpen,
  certificate: Award,
  teacher_feedback: MessageSquare,
};

function RecentActivityWidget({ widget }: { widget: DashboardWidget }) {
  const subjects = useSubjectStore((s) => s.subjects);
  const config = parseRecentActivityConfig(widget.configuration);
  const { data, loading, error } = useWidgetData(() => db.listRecentActivity(100), []);
  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((subject) => [subject.id, subject])), [subjects]);

  const activity = useMemo(() => {
    if (!data) return [];
    const filtered = config.categories.length > 0
      ? data.filter((item) => (config.categories as string[]).includes(item.entityType))
      : data;
    return filtered.slice(0, config.count);
  }, [data, config.categories, config.count]);

  if (loading) return <WidgetLoading />;
  if (error) return <WidgetError message={error} />;
  if (activity.length === 0) {
    return <WidgetEmpty icon={History} title="No recent activity" description="Changes to your academic records will appear here." compact />;
  }

  return (
    <ul className="space-y-3">
      {activity.map((item) => {
        const subject = item.subjectId ? subjectMap[item.subjectId] : null;
        const Icon = ACTIVITY_ICONS[item.entityType] || Clock;
        return (
          <li key={item.id} className="flex gap-3">
            <div
              className={cn(
                "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                subject ? "subject-tint" : "border-transparent bg-bg-muted text-text-muted",
              )}
              style={subject ? subjectColorVar(subject.color) : undefined}
            >
              <Icon size={14} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-text">{item.title}</p>
              <p className="text-xs text-text-muted">
                {subject?.name ? `${subject.name} · ` : ""}
                {formatRelativeDateTime(item.createdAt)}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function AcademicGoalsWidget({ widget }: { widget: DashboardWidget }) {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const config = parseAcademicGoalsConfig(widget.configuration);
  const { data, loading, error } = useWidgetData(() => db.listAllAcademicGoals(), []);
  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((subject) => [subject.id, subject])), [subjects]);

  const goals = useMemo(() => {
    if (!data) return [];
    const selected = new Set(config.subjectIds);
    return data
      .filter((goal) => config.includeCompleted || !goal.completed)
      .filter((goal) => selected.size === 0 || selected.has(goal.subjectId))
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.targetDate && b.targetDate) return a.targetDate.localeCompare(b.targetDate);
        if (a.targetDate) return -1;
        if (b.targetDate) return 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      })
      .slice(0, config.count);
  }, [data, config.includeCompleted, config.subjectIds, config.count]);

  if (loading) return <WidgetLoading />;
  if (error) return <WidgetError message={error} />;
  if (goals.length === 0) {
    return (
      <WidgetEmpty
        icon={Target}
        title={config.includeCompleted ? "No goals yet" : "No active goals"}
        description="Add academic goals inside a subject workspace to track progress here."
        action={<Button variant="secondary" size="sm" onClick={() => navigate("/goals")}>View goals</Button>}
        compact
      />
    );
  }

  return (
    <ul className="space-y-2">
      {goals.map((goal) => {
        const subject = subjectMap[goal.subjectId];
        const progress = goal.completed ? 100 : Math.min(100, Math.max(0, goal.progress ?? 0));
        return (
          <li key={goal.id}>
            <button
              type="button"
              onClick={() => navigate(`/subjects/${goal.subjectId}?tab=goals`)}
              className="w-full rounded-md border border-border bg-bg-subtle/40 px-3 py-2 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="flex items-center gap-2">
                <SubjectDot color={subject?.color} />
                <p className="min-w-0 flex-1 truncate text-sm font-medium text-text">{goal.title}</p>
                {goal.completed ? <CheckCircle2 size={14} className="shrink-0 text-success" aria-label="Completed" /> : <span className="text-xs text-text-muted">{progress}%</span>}
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg-muted">
                <div className={goal.completed ? "h-full rounded-full bg-success" : "h-full rounded-full bg-primary"} style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-1 truncate text-[11px] text-text-faint">
                {subject?.name || "Unknown subject"}{goal.targetDate ? ` · Target ${formatShortDate(goal.targetDate)}` : ""}
              </p>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function PinnedNotesWidget({ widget }: { widget: DashboardWidget }) {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const config = parsePinnedNotesConfig(widget.configuration);
  const subjectKey = subjects.map((subject) => subject.id).join("|");
  const { data, loading, error } = useWidgetData(
    async () => {
      const notesBySubject = await Promise.all(subjects.map((subject) => db.listNotes(subject.id)));
      return notesBySubject.flat().filter((note) => note.isPinned);
    },
    [subjectKey],
  );
  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((subject) => [subject.id, subject])), [subjects]);

  const notes = useMemo(() => {
    if (!data) return [];
    return [...data]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, config.count);
  }, [data, config.count]);

  if (loading) return <WidgetLoading />;
  if (error) return <WidgetError message={error} />;
  if (notes.length === 0) {
    return <WidgetEmpty icon={Pin} title="No pinned notes" description="Pin notes from any subject workspace to feature them on your dashboard." compact />;
  }

  return (
    <ul className="space-y-2">
      {notes.map((note) => {
        const subject = subjectMap[note.subjectId];
        return (
          <li key={note.id}>
            <button
              type="button"
              onClick={() => navigate(`/subjects/${note.subjectId}?tab=notes`)}
              className="w-full rounded-md border border-border bg-bg-subtle/40 px-3 py-2 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="flex items-start gap-2">
                <Pin size={13} className="mt-1 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text">{note.title}</p>
                  {config.includeContent && <p className="mt-0.5 text-xs text-text-muted">{truncate(note.content || "No content", 110)}</p>}
                  <p className="mt-1 flex items-center gap-1.5 text-[11px] text-text-faint">
                    <SubjectDot color={subject?.color} />
                    {subject?.name || "Unknown subject"} · Updated {formatShortDate(note.updatedAt)}
                  </p>
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function PerformanceOverviewWidget({ widget }: { widget: DashboardWidget }) {
  const subjects = useSubjectStore((s) => s.subjects);
  const config = parsePerformanceOverviewConfig(widget.configuration);
  const { data, loading, error } = useWidgetData(() => db.listAllTestResults(), []);
  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((subject) => [subject.id, subject])), [subjects]);

  const scored = useMemo(() => {
    if (!data) return [];
    const selected = new Set(config.subjectIds);
    const cutoff = config.period === "all" ? null : addDaysIso(localTodayIso(), -Number(config.period));
    const entries = data
      .filter((result) => selected.size === 0 || selected.has(result.subjectId))
      .filter((result) => {
        if (!cutoff) return true;
        if (!result.testDate) return false;
        return result.testDate >= cutoff;
      })
      .map((result) => ({ result, percent: percentOf(result.score, result.maxScore, result.percentage) }));
    return entries.filter(
      (entry): entry is { result: TestResult; percent: number } =>
        entry.percent != null && Number.isFinite(entry.percent),
    );
  }, [data, config.subjectIds, config.period]);

  const stats = useMemo(() => {
    if (scored.length === 0) return null;
    const values = scored.map((entry) => entry.percent);
    const average = values.reduce((sum, value) => sum + value, 0) / values.length;
    return {
      average,
      best: Math.max(...values),
      lowest: Math.min(...values),
      count: scored.length,
    };
  }, [scored]);

  const breakdown = useMemo(() => {
    if (!config.showBreakdown) return [];
    const groups = new Map<string, number[]>();
    for (const entry of scored) {
      const list = groups.get(entry.result.subjectId) ?? [];
      list.push(entry.percent);
      groups.set(entry.result.subjectId, list);
    }
    return Array.from(groups.entries())
      .map(([subjectId, values]) => ({
        subjectId,
        average: values.reduce((sum, value) => sum + value, 0) / values.length,
        count: values.length,
      }))
      .sort((a, b) => b.average - a.average)
      .slice(0, 5);
  }, [scored, config.showBreakdown]);

  if (loading) return <WidgetLoading />;
  if (error) return <WidgetError message={error} />;
  if (!stats) {
    return (
      <WidgetEmpty
        icon={TrendingUp}
        title="No performance data yet"
        description="Add test results with scores in your subjects to see averages and trends here."
        compact
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <StatTile label="Average" value={`${Math.round(stats.average)}%`} icon={TrendingUp} tone="primary" />
        <StatTile label="Assessments" value={stats.count} icon={FlaskConical} tone="default" />
        <StatTile label="Best result" value={`${Math.round(stats.best)}%`} icon={GraduationCap} tone="success" />
        <StatTile label="Lowest result" value={`${Math.round(stats.lowest)}%`} icon={Clock} tone="warning" />
      </div>

      {breakdown.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-text-faint">By subject</p>
          <ul className="space-y-2">
            {breakdown.map((entry) => {
              const subject = subjectMap[entry.subjectId];
              return (
                <li key={entry.subjectId} className="flex items-center gap-2">
                  <SubjectDot color={subject?.color} />
                  <span className="min-w-0 flex-1 truncate text-xs text-text">{subject?.name || "Unknown subject"}</span>
                  <span className="text-xs font-medium text-text">{Math.round(entry.average)}%</span>
                  <span className="w-8 text-right text-[11px] text-text-faint">{entry.count}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function StatTile({ label, value, icon: Icon, tone }: { label: string; value: string | number; icon: LucideIcon; tone: "primary" | "success" | "warning" | "default" }) {
  const toneClass = {
    primary: "bg-primary-soft text-primary",
    success: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    default: "bg-bg-muted text-text-muted",
  }[tone];
  return (
    <div className="rounded-lg border border-border bg-bg-subtle/50 p-3">
      <div className="flex items-center gap-2">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${toneClass}`}><Icon size={14} /></span>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold leading-tight text-text">{value}</p>
          <p className="truncate text-[11px] text-text-muted">{label}</p>
        </div>
      </div>
    </div>
  );
}

const QUICK_ACTION_DEFINITIONS: Record<QuickActionKey, { label: string; hint: string; icon: LucideIcon }> = {
  add_subject: { label: "Add subject", hint: "Create a new subject workspace", icon: BookOpen },
  create_note: { label: "Create note", hint: "Capture an idea or study note", icon: StickyNote },
  add_test_result: { label: "Add test result", hint: "Record a new assessment result", icon: FlaskConical },
  create_assignment: { label: "Create assignment", hint: "Track homework and deadlines", icon: ClipboardList },
  add_resource: { label: "Add resource", hint: "Save a link or study material", icon: FolderOpen },
  create_goal: { label: "Create goal", hint: "Set a target for a subject", icon: Target },
};

function QuickActionsWidget({ widget, onQuickAction }: { widget: DashboardWidget; onQuickAction: (action: QuickActionKey) => void }) {
  const config = parseQuickActionsConfig(widget.configuration);
  const actions = config.actions.length > 0 ? config.actions : (Object.keys(QUICK_ACTION_DEFINITIONS) as QuickActionKey[]);

  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {actions.map((action) => {
        const definition = QUICK_ACTION_DEFINITIONS[action];
        if (!definition) return null;
        const Icon = definition.icon;
        return (
          <button
            key={action}
            type="button"
            onClick={() => onQuickAction(action)}
            className="flex min-w-0 items-start gap-3 rounded-lg border border-border bg-bg-subtle/30 p-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary"><Icon size={15} /></span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-text">{definition.label}</span>
              <span className="block truncate text-xs text-text-muted">{definition.hint}</span>
            </span>
          </button>
        );
      })}
      <div className="hidden items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-xs text-text-faint sm:flex">
        <Zap size={13} /> Configure these shortcuts in the widget settings.
      </div>
    </div>
  );
}

// Re-exported so widget cards can label configured widgets without importing config helpers.
export type { WidgetConfigMap };
