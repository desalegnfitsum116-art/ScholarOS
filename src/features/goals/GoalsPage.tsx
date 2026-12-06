import { useCallback, useEffect, useMemo, useState } from "react";
import { Target, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { SubjectDot } from "../../components/ui/SubjectAvatar";
import { db } from "../../lib/tauri/database";
import { useSubjectStore } from "../../stores/subjectStore";
import { dueLabel } from "../../lib/records";
import { cn } from "../../lib/utils";
import type { AcademicGoal } from "../../types/database";

type SortKey = "target" | "progress" | "subject" | "title";

export function GoalsPage() {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const [items, setItems] = useState<AcademicGoal[]>([]);
  const [query, setQuery] = useState("");
  const [subjectId, setSubjectId] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<SortKey>("target");
  const [showCompleted, setShowCompleted] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setItems(await db.listAllAcademicGoals()); } catch (e: any) { setError(e?.message || String(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const categories = useMemo(() => Array.from(new Set(items.map((g) => g.category?.trim()).filter((c): c is string => !!c))).sort((a, b) => a.localeCompare(b)), [items]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((g) => {
      if (!showCompleted && g.completed) return false;
      if (subjectId !== "all" && g.subjectId !== subjectId) return false;
      if (category !== "all" && (g.category?.trim() || "") !== category) return false;
      if (q && !`${g.title} ${g.description ?? ""} ${g.category ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return list.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      switch (sort) {
        case "progress": return (b.progress ?? 0) - (a.progress ?? 0);
        case "subject": return (subjectMap[a.subjectId]?.name ?? "").localeCompare(subjectMap[b.subjectId]?.name ?? "");
        case "title": return a.title.localeCompare(b.title);
        default: return (a.targetDate ?? "9999-12-31").localeCompare(b.targetDate ?? "9999-12-31");
      }
    });
  }, [items, query, subjectId, category, sort, showCompleted, subjectMap]);

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Goals" description="Track academic goals across all subjects with progress and categories." />
      {error && <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <div className="relative flex-1 md:min-w-56"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><Input className="pl-9" placeholder="Search goals..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search goals" /></div>
        <Select className="w-full md:w-40" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category"><option value="all">All categories</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
        <Select className="w-full md:w-44" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} aria-label="Filter by subject"><option value="all">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select className="w-full md:w-36" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort goals"><option value="target">Target date</option><option value="progress">Progress</option><option value="subject">Subject</option><option value="title">Title</option></Select>
        <label className="inline-flex items-center gap-2 text-sm text-text-muted"><input type="checkbox" checked={showCompleted} onChange={(e) => setShowCompleted(e.target.checked)} /> Show completed</label>
      </div>
      {filtered.length === 0 ? <Card><CardContent className="p-6"><EmptyState icon={Target} title="No goals found" description="Goals created in subject workspaces will appear here." /></CardContent></Card> : (
        <div className="space-y-2">
          {filtered.map((g) => {
            const s = subjectMap[g.subjectId];
            const progress = g.completed ? 100 : g.progress ?? 0;
            return (
              <div key={g.id} className="cursor-pointer rounded-lg border border-border bg-surface p-4 hover:bg-surface-hover" onClick={() => navigate(`/subjects/${g.subjectId}?tab=goals`)}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={cn("font-medium", g.completed ? "text-text-muted line-through" : "text-text")}>{g.title}</p>
                      {g.category && <Badge tone="primary">{g.category}</Badge>}
                    </div>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-text-muted"><SubjectDot color={s?.color} />{s?.name || "Unknown subject"}{g.targetDate ? ` · ${dueLabel(g.targetDate)}` : ""}</p>
                    {g.description && <p className="mt-1 line-clamp-1 text-sm text-text-muted">{g.description}</p>}
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-bg-muted">
                        <div className={cn("h-full rounded-full", g.completed || progress >= 100 ? "bg-success" : progress >= 50 ? "bg-primary" : "bg-warning")} style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
                      </div>
                      <span className="text-xs text-text-muted">{Math.round(progress)}%</span>
                    </div>
                  </div>
                  <Badge tone={g.completed ? "success" : "default"}>{g.completed ? "Completed" : "Active"}</Badge>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
