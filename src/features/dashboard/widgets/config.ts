import type { DashboardWidget } from "../../../types/database";

export const WIDGET_TYPES = [
  "my_subjects",
  "upcoming_deadlines",
  "recent_activity",
  "academic_goals",
  "pinned_notes",
  "performance_overview",
  "quick_actions",
] as const;

export type WidgetType = (typeof WIDGET_TYPES)[number];

export const ACTIVITY_CATEGORIES = [
  "subject",
  "note",
  "assignment",
  "test_result",
  "resource",
  "certificate",
  "teacher_feedback",
] as const;

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const QUICK_ACTION_KEYS = [
  "add_subject",
  "create_note",
  "add_test_result",
  "create_assignment",
  "add_resource",
  "create_goal",
] as const;

export type QuickActionKey = (typeof QUICK_ACTION_KEYS)[number];

export interface WidgetConfigMap {
  my_subjects: {
    mode: "all" | "favorites" | "selected";
    subjectIds: string[];
    count: number;
    showDetails: boolean;
  };
  upcoming_deadlines: {
    range: "7" | "30" | "all";
    count: number;
    includeOverdue: boolean;
  };
  recent_activity: {
    count: number;
    categories: ActivityCategory[];
  };
  academic_goals: {
    count: number;
    includeCompleted: boolean;
    subjectIds: string[];
  };
  pinned_notes: {
    count: number;
    includeContent: boolean;
  };
  performance_overview: {
    subjectIds: string[];
    period: "all" | "30" | "90" | "365";
    showBreakdown: boolean;
  };
  quick_actions: {
    actions: QuickActionKey[];
  };
}

export type WidgetConfig = WidgetConfigMap[WidgetType];

function makeDefaultConfigs(): WidgetConfigMap {
  return {
    my_subjects: { mode: "all", subjectIds: [], count: 6, showDetails: true },
    upcoming_deadlines: { range: "30", count: 6, includeOverdue: true },
    recent_activity: { count: 6, categories: [] },
    academic_goals: { count: 4, includeCompleted: false, subjectIds: [] },
    pinned_notes: { count: 4, includeContent: true },
    performance_overview: { subjectIds: [], period: "all", showBreakdown: true },
    quick_actions: {
      actions: ["add_subject", "create_note", "add_test_result", "create_assignment", "add_resource"],
    },
  };
}

export const DEFAULT_WIDGET_CONFIGS: WidgetConfigMap = makeDefaultConfigs();

export function isWidgetType(value: string): value is WidgetType {
  return (WIDGET_TYPES as readonly string[]).includes(value);
}

export function isQuickActionKey(value: string): value is QuickActionKey {
  return (QUICK_ACTION_KEYS as readonly string[]).includes(value);
}

export function defaultConfigFor(type: WidgetType): WidgetConfig {
  return JSON.parse(JSON.stringify(DEFAULT_WIDGET_CONFIGS[type])) as WidgetConfig;
}

export function makeLocalId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function asObject(raw: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asCount(value: unknown, fallback: number, min = 1, max = 50): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function asOption<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === "string" && (options as readonly string[]).includes(value) ? (value as T) : fallback;
}

function asStringArray(value: unknown, max = 100): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.slice(0, 100))
    .slice(0, max);
}

export function parseMySubjectsConfig(raw: string): WidgetConfigMap["my_subjects"] {
  const value = asObject(raw);
  const defaults = DEFAULT_WIDGET_CONFIGS.my_subjects;
  return {
    mode: asOption(value.mode, ["all", "favorites", "selected"] as const, defaults.mode),
    subjectIds: asStringArray(value.subjectIds),
    count: asCount(value.count, defaults.count),
    showDetails: asBool(value.showDetails, defaults.showDetails),
  };
}

export function parseUpcomingDeadlinesConfig(raw: string): WidgetConfigMap["upcoming_deadlines"] {
  const value = asObject(raw);
  const defaults = DEFAULT_WIDGET_CONFIGS.upcoming_deadlines;
  return {
    range: asOption(value.range, ["7", "30", "all"] as const, defaults.range),
    count: asCount(value.count, defaults.count),
    includeOverdue: asBool(value.includeOverdue, defaults.includeOverdue),
  };
}

export function parseRecentActivityConfig(raw: string): WidgetConfigMap["recent_activity"] {
  const value = asObject(raw);
  const defaults = DEFAULT_WIDGET_CONFIGS.recent_activity;
  const categories = asStringArray(value.categories, 20)
    .filter((item): item is ActivityCategory => (ACTIVITY_CATEGORIES as readonly string[]).includes(item));
  return {
    count: asCount(value.count, defaults.count),
    categories,
  };
}

export function parseAcademicGoalsConfig(raw: string): WidgetConfigMap["academic_goals"] {
  const value = asObject(raw);
  const defaults = DEFAULT_WIDGET_CONFIGS.academic_goals;
  return {
    count: asCount(value.count, defaults.count),
    includeCompleted: asBool(value.includeCompleted, defaults.includeCompleted),
    subjectIds: asStringArray(value.subjectIds),
  };
}

export function parsePinnedNotesConfig(raw: string): WidgetConfigMap["pinned_notes"] {
  const value = asObject(raw);
  const defaults = DEFAULT_WIDGET_CONFIGS.pinned_notes;
  return {
    count: asCount(value.count, defaults.count),
    includeContent: asBool(value.includeContent, defaults.includeContent),
  };
}

export function parsePerformanceOverviewConfig(raw: string): WidgetConfigMap["performance_overview"] {
  const value = asObject(raw);
  const defaults = DEFAULT_WIDGET_CONFIGS.performance_overview;
  return {
    subjectIds: asStringArray(value.subjectIds),
    period: asOption(value.period, ["all", "30", "90", "365"] as const, defaults.period),
    showBreakdown: asBool(value.showBreakdown, defaults.showBreakdown),
  };
}

export function parseQuickActionsConfig(raw: string): WidgetConfigMap["quick_actions"] {
  const value = asObject(raw);
  const defaults = DEFAULT_WIDGET_CONFIGS.quick_actions;
  const actions = asStringArray(value.actions, QUICK_ACTION_KEYS.length)
    .filter(isQuickActionKey);
  return {
    actions: actions.length > 0 ? actions : defaults.actions,
  };
}

export function parseWidgetConfig(type: WidgetType, raw: string): WidgetConfig {
  switch (type) {
    case "my_subjects": return parseMySubjectsConfig(raw);
    case "upcoming_deadlines": return parseUpcomingDeadlinesConfig(raw);
    case "recent_activity": return parseRecentActivityConfig(raw);
    case "academic_goals": return parseAcademicGoalsConfig(raw);
    case "pinned_notes": return parsePinnedNotesConfig(raw);
    case "performance_overview": return parsePerformanceOverviewConfig(raw);
    case "quick_actions": return parseQuickActionsConfig(raw);
  }
}

export function serializeWidgetConfig(type: WidgetType, raw: string): string {
  return JSON.stringify(parseWidgetConfig(type, raw));
}

export function widgetConfigSubjectIds(widget: DashboardWidget): string[] {
  if (!isWidgetType(widget.widgetType)) return [];
  const config = parseWidgetConfig(widget.widgetType, widget.configuration);
  if (widget.widgetType === "my_subjects") return (config as WidgetConfigMap["my_subjects"]).subjectIds;
  if (widget.widgetType === "academic_goals") return (config as WidgetConfigMap["academic_goals"]).subjectIds;
  if (widget.widgetType === "performance_overview") return (config as WidgetConfigMap["performance_overview"]).subjectIds;
  return [];
}
