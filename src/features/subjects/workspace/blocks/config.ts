import type { WorkspaceBlock } from "../../../../types/database";

export const BLOCK_TYPES = [
  "overview",
  "notes",
  "test_results",
  "assignments",
  "resources",
  "feedback",
  "certificates",
  "revision",
  "goals",
  "recent_activity",
  "custom_text",
  "checklist",
  "important_links",
  "pinned_notes",
  "upcoming_deadlines",
  "performance_summary",
  "custom_information",
] as const;

export type BlockType = (typeof BLOCK_TYPES)[number];

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ImportantLink {
  id: string;
  label: string;
  url: string;
}

export interface InfoField {
  id: string;
  label: string;
  value: string;
}

export interface BlockConfigMap {
  overview: Record<string, never>;
  notes: { count: number; sort: "updated" | "created" | "title"; pinnedOnly: boolean };
  test_results: { count: number; sort: "recent" | "oldest"; showSummary: boolean };
  assignments: { count: number; filter: "upcoming" | "completed" | "all"; priority: "all" | "low" | "medium" | "high" };
  resources: { count: number; view: "list" | "grid"; categories: string[] };
  feedback: { count: number; filter: "all" | "reviewed" | "unreviewed" };
  certificates: { count: number };
  revision: { count: number; includeCompleted: boolean };
  goals: { count: number; includeCompleted: boolean };
  recent_activity: { count: number };
  custom_text: { title: string; body: string };
  checklist: { title: string; items: ChecklistItem[] };
  important_links: { title: string; links: ImportantLink[] };
  pinned_notes: { count: number };
  upcoming_deadlines: { count: number; daysAhead: number; includeOverdue: boolean };
  performance_summary: { count: number };
  custom_information: { title: string; fields: InfoField[] };
}

export type BlockConfig = BlockConfigMap[BlockType];

function makeDefaultConfigs(): BlockConfigMap {
  return {
    overview: {},
    notes: { count: 5, sort: "updated", pinnedOnly: false },
    test_results: { count: 5, sort: "recent", showSummary: true },
    assignments: { count: 5, filter: "upcoming", priority: "all" },
    resources: { count: 5, view: "list", categories: [] },
    feedback: { count: 3, filter: "all" },
    certificates: { count: 4 },
    revision: { count: 5, includeCompleted: true },
    goals: { count: 4, includeCompleted: true },
    recent_activity: { count: 6 },
    custom_text: { title: "Custom text", body: "" },
    checklist: { title: "Checklist", items: [] },
    important_links: { title: "Important links", links: [] },
    pinned_notes: { count: 4 },
    upcoming_deadlines: { count: 5, daysAhead: 14, includeOverdue: true },
    performance_summary: { count: 5 },
    custom_information: { title: "Custom information", fields: [] },
  };
}

export const DEFAULT_BLOCK_CONFIGS: BlockConfigMap = makeDefaultConfigs();

export function isBlockType(value: string): value is BlockType {
  return (BLOCK_TYPES as readonly string[]).includes(value);
}

export function makeLocalId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function defaultConfigFor(type: BlockType): BlockConfig {
  return JSON.parse(JSON.stringify(DEFAULT_BLOCK_CONFIGS[type])) as BlockConfig;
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

function asString(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== "string") return fallback;
  return value.slice(0, maxLength);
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

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value.slice(0, 100) : [];
}

export function parseNotesConfig(raw: string): BlockConfigMap["notes"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.notes;
  return {
    count: asCount(value.count, defaults.count),
    sort: asOption(value.sort, ["updated", "created", "title"] as const, defaults.sort),
    pinnedOnly: asBool(value.pinnedOnly, defaults.pinnedOnly),
  };
}

export function parseTestResultsConfig(raw: string): BlockConfigMap["test_results"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.test_results;
  return {
    count: asCount(value.count, defaults.count),
    sort: asOption(value.sort, ["recent", "oldest"] as const, defaults.sort),
    showSummary: asBool(value.showSummary, defaults.showSummary),
  };
}

export function parseAssignmentsConfig(raw: string): BlockConfigMap["assignments"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.assignments;
  return {
    count: asCount(value.count, defaults.count),
    filter: asOption(value.filter, ["upcoming", "completed", "all"] as const, defaults.filter),
    priority: asOption(value.priority, ["all", "low", "medium", "high"] as const, defaults.priority),
  };
}

export function parseResourcesConfig(raw: string): BlockConfigMap["resources"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.resources;
  const categories = asArray(value.categories).filter((item): item is string => typeof item === "string").slice(0, 20);
  return {
    count: asCount(value.count, defaults.count),
    view: asOption(value.view, ["list", "grid"] as const, defaults.view),
    categories,
  };
}

export function parseFeedbackConfig(raw: string): BlockConfigMap["feedback"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.feedback;
  return {
    count: asCount(value.count, defaults.count),
    filter: asOption(value.filter, ["all", "reviewed", "unreviewed"] as const, defaults.filter),
  };
}

export function parseCountConfig(raw: string, fallback = 4): { count: number } {
  return { count: asCount(asObject(raw).count, fallback) };
}

export function parseRevisionConfig(raw: string): BlockConfigMap["revision"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.revision;
  return {
    count: asCount(value.count, defaults.count),
    includeCompleted: asBool(value.includeCompleted, defaults.includeCompleted),
  };
}

export function parseGoalsConfig(raw: string): BlockConfigMap["goals"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.goals;
  return {
    count: asCount(value.count, defaults.count),
    includeCompleted: asBool(value.includeCompleted, defaults.includeCompleted),
  };
}

export function parseUpcomingDeadlinesConfig(raw: string): BlockConfigMap["upcoming_deadlines"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.upcoming_deadlines;
  return {
    count: asCount(value.count, defaults.count),
    daysAhead: asCount(value.daysAhead, defaults.daysAhead, 1, 365),
    includeOverdue: asBool(value.includeOverdue, defaults.includeOverdue),
  };
}

export function parseCustomTextConfig(raw: string): BlockConfigMap["custom_text"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.custom_text;
  return {
    title: asString(value.title, defaults.title, 200),
    body: asString(value.body, defaults.body, 10_000),
  };
}

export function parseChecklistConfig(raw: string): BlockConfigMap["checklist"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.checklist;
  const items = asArray(value.items)
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item))
    .map((item) => ({
      id: typeof item.id === "string" && item.id ? item.id : makeLocalId(),
      text: asString(item.text, "", 500),
      done: asBool(item.done, false),
    }))
    .filter((item) => item.text.trim().length > 0);
  return {
    title: asString(value.title, defaults.title, 200),
    items,
  };
}

export function parseLinksConfig(raw: string): BlockConfigMap["important_links"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.important_links;
  const links = asArray(value.links)
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item))
    .map((item) => ({
      id: typeof item.id === "string" && item.id ? item.id : makeLocalId(),
      label: asString(item.label, "", 200),
      url: asString(item.url, "", 2_000),
    }))
    .filter((item) => item.label.trim().length > 0 || item.url.trim().length > 0);
  return {
    title: asString(value.title, defaults.title, 200),
    links,
  };
}

export function parseInfoConfig(raw: string): BlockConfigMap["custom_information"] {
  const value = asObject(raw);
  const defaults = DEFAULT_BLOCK_CONFIGS.custom_information;
  const fields = asArray(value.fields)
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item))
    .map((item) => ({
      id: typeof item.id === "string" && item.id ? item.id : makeLocalId(),
      label: asString(item.label, "", 200),
      value: asString(item.value, "", 2_000),
    }))
    .filter((item) => item.label.trim().length > 0 || item.value.trim().length > 0);
  return {
    title: asString(value.title, defaults.title, 200),
    fields,
  };
}

export function parseBlockConfig(type: BlockType, raw: string): BlockConfig {
  switch (type) {
    case "overview": return {};
    case "notes": return parseNotesConfig(raw);
    case "test_results": return parseTestResultsConfig(raw);
    case "assignments": return parseAssignmentsConfig(raw);
    case "resources": return parseResourcesConfig(raw);
    case "feedback": return parseFeedbackConfig(raw);
    case "certificates": return parseCountConfig(raw, DEFAULT_BLOCK_CONFIGS.certificates.count);
    case "revision": return parseRevisionConfig(raw);
    case "goals": return parseGoalsConfig(raw);
    case "recent_activity": return parseCountConfig(raw, DEFAULT_BLOCK_CONFIGS.recent_activity.count);
    case "custom_text": return parseCustomTextConfig(raw);
    case "checklist": return parseChecklistConfig(raw);
    case "important_links": return parseLinksConfig(raw);
    case "pinned_notes": return parseCountConfig(raw, DEFAULT_BLOCK_CONFIGS.pinned_notes.count);
    case "upcoming_deadlines": return parseUpcomingDeadlinesConfig(raw);
    case "performance_summary": return parseCountConfig(raw, DEFAULT_BLOCK_CONFIGS.performance_summary.count);
    case "custom_information": return parseInfoConfig(raw);
  }
}

export function serializeBlockConfig(type: BlockType, raw: string): string {
  return JSON.stringify(parseBlockConfig(type, raw));
}

export function blockConfigTitle(block: WorkspaceBlock): string | null {
  if (!isBlockType(block.blockType)) return null;
  const config = parseBlockConfig(block.blockType, block.configuration);
  if (block.blockType === "custom_text") return (config as BlockConfigMap["custom_text"]).title;
  if (block.blockType === "checklist") return (config as BlockConfigMap["checklist"]).title;
  if (block.blockType === "important_links") return (config as BlockConfigMap["important_links"]).title;
  if (block.blockType === "custom_information") return (config as BlockConfigMap["custom_information"]).title;
  return null;
}
