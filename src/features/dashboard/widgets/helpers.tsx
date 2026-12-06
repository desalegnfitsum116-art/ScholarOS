import { useEffect, useState, type DependencyList, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../../lib/utils";

export function useWidgetData<T>(load: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    load()
      .then((value) => {
        if (active) {
          setData(value);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : String((reason as { message?: unknown })?.message ?? reason));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // The caller provides the values that should trigger a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error };
}

export function WidgetEmpty({
  icon: Icon,
  title,
  description,
  action,
  compact,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-bg-subtle/50 text-center",
        compact ? "px-4 py-5" : "px-6 py-8",
      )}
    >
      <div className={cn("flex items-center justify-center rounded-full bg-bg-muted text-text-muted", compact ? "mb-2 h-8 w-8" : "mb-3 h-11 w-11")}>
        <Icon size={compact ? 15 : 20} />
      </div>
      <p className="text-sm font-medium text-text">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-text-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function WidgetLoading() {
  return (
    <div className="space-y-2" aria-label="Loading widget content">
      <div className="h-4 w-2/3 animate-pulse rounded bg-bg-muted" />
      <div className="h-4 w-full animate-pulse rounded bg-bg-muted" />
      <div className="h-4 w-1/2 animate-pulse rounded bg-bg-muted" />
    </div>
  );
}

export function WidgetError({ message }: { message: string }) {
  return <p className="rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{message}</p>;
}

export function formatShortDate(value?: string | null): string {
  if (!value) return "No date";
  const date = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
}

export function formatRelativeDateTime(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

export function percentOf(score?: number | null, maxScore?: number | null, percentage?: number | null): number | null {
  if (percentage != null && Number.isFinite(percentage)) return percentage;
  if (score != null && maxScore != null && maxScore > 0) return (score / maxScore) * 100;
  return null;
}

export function truncate(value: string, length = 120): string {
  const text = value.trim().replace(/\s+/g, " ");
  return text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;
}

export function localTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysIso(base: string, days: number): string {
  const date = new Date(`${base}T00:00:00`);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}
