export type DueState = "overdue" | "today" | "soon" | "upcoming" | "none";

/** Parse a date-only string (YYYY-MM-DD) in local time. */
export function parseDateOnly(value?: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export function dueState(value?: string | null): DueState {
  const date = parseDateOnly(value);
  if (!date) return "none";
  const diffDays = Math.round((date.getTime() - startOfToday().getTime()) / 86_400_000);
  if (diffDays < 0) return "overdue";
  if (diffDays === 0) return "today";
  if (diffDays <= 3) return "soon";
  return "upcoming";
}

export function dueLabel(value?: string | null): string {
  const date = parseDateOnly(value);
  if (!date) return "No due date";
  const state = dueState(value);
  const formatted = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
  if (state === "overdue") {
    const days = Math.abs(Math.round((date.getTime() - startOfToday().getTime()) / 86_400_000));
    return `Overdue by ${days} day${days === 1 ? "" : "s"}`;
  }
  if (state === "today") return "Due today";
  if (state === "soon") return `Due ${formatted}`;
  return formatted;
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export const PRIORITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };
export const STATUS_RANK: Record<string, number> = { in_progress: 0, not_started: 1, completed: 2 };
