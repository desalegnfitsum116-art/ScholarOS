import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus, Pencil, Trash2, Search, Target, CheckCircle2, Circle,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card, CardContent } from "../../../components/ui/Card";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { Textarea } from "../../../components/ui/Textarea";
import { Modal } from "../../../components/ui/Modal";
import { Badge } from "../../../components/ui/Badge";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import { dueLabel, dueState } from "../../../lib/records";
import { cn } from "../../../lib/utils";
import type { AcademicGoal } from "../../../types/database";

const CATEGORY_SUGGESTIONS = ["Academic", "Study habits", "Exam preparation", "Skills", "Personal"];
type SortKey = "target" | "progress" | "created" | "title";

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong. Please try again.";
}

function ProgressBar({ value, completed }: { value: number; completed: boolean }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-bg-muted">
      <div className={cn("h-full rounded-full transition-all", completed || value >= 100 ? "bg-success" : value >= 50 ? "bg-primary" : "bg-warning")} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function GoalsSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<AcademicGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<AcademicGoal> | null>(null);
  const [deleting, setDeleting] = useState<AcademicGoal | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showCompleted, setShowCompleted] = useState(true);
  const [sort, setSort] = useState<SortKey>("target");

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await db.listAcademicGoals(subjectId)); setError(null); }
    catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, [subjectId]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!editing?.title?.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await db.saveAcademicGoal({
        id: editing.id,
        subjectId,
        title: editing.title.trim(),
        description: editing.description || undefined,
        targetDate: editing.targetDate || undefined,
        completed: !!editing.completed,
        progress: editing.progress ?? undefined,
        category: editing.category || undefined,
      });
      setEditing(null);
      await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  const toggleCompleted = async (goal: AcademicGoal) => {
    try {
      await db.saveAcademicGoal({
        id: goal.id,
        subjectId,
        title: goal.title,
        description: goal.description || undefined,
        targetDate: goal.targetDate || undefined,
        completed: !goal.completed,
        progress: goal.completed ? goal.progress ?? undefined : 100,
        category: goal.category || undefined,
      });
      await load();
    } catch (e) { setError(errorMessage(e)); }
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      const category = item.category?.trim();
      if (category) set.add(category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (!showCompleted && item.completed) return false;
      if (categoryFilter !== "all" && (item.category?.trim() || "") !== categoryFilter) return false;
      if (!q) return true;
      return `${item.title} ${item.description ?? ""} ${item.category ?? ""}`.toLowerCase().includes(q);
    });
    return list.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      switch (sort) {
        case "progress": return (b.progress ?? 0) - (a.progress ?? 0);
        case "created": return b.createdAt.localeCompare(a.createdAt);
        case "title": return a.title.localeCompare(b.title);
        default: return (a.targetDate ?? "9999-12-31").localeCompare(b.targetDate ?? "9999-12-31");
      }
    });
  }, [items, query, showCompleted, categoryFilter, sort]);

  const stats = useMemo(() => {
    const total = items.length;
    const completed = items.filter((item) => item.completed).length;
    const avg = total ? items.reduce((sum, item) => sum + (item.completed ? 100 : item.progress ?? 0), 0) / total : 0;
    return { total, completed, avg };
  }, [items]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Academic Goals</h2>
          <p className="text-sm text-text-muted">Set goals with categories, target dates, and progress so you can track momentum.</p>
        </div>
        <Button variant="primary" onClick={() => setEditing({ title: "", completed: false, category: "Academic" })}><Plus size={16} /> Add goal</Button>
      </div>

      {error && <div className="mb-3 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}

      {items.length > 0 && (
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-surface p-4">
            <p className="text-xs uppercase tracking-wider text-text-faint">Active goals</p>
            <p className="mt-1 text-2xl font-semibold text-text">{stats.total - stats.completed}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <p className="text-xs uppercase tracking-wider text-text-faint">Completed</p>
            <p className="mt-1 text-2xl font-semibold text-success">{stats.completed}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <p className="text-xs uppercase tracking-wider text-text-faint">Average progress</p>
            <p className="mt-1 text-2xl font-semibold text-text">{Math.round(stats.avg)}%</p>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search goals..." className="pl-8" aria-label="Search goals" />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="md:w-40" aria-label="Filter by category">
            <option value="all">All categories</option>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="md:w-40" aria-label="Sort goals">
            <option value="target">Target date</option>
            <option value="progress">Progress</option>
            <option value="created">Newest first</option>
            <option value="title">Title A–Z</option>
          </Select>
          <label className="inline-flex items-center gap-2 text-sm text-text-muted"><input type="checkbox" checked={showCompleted} onChange={(e) => setShowCompleted(e.target.checked)} /> Show completed</label>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-text-muted">Loading goals...</p>
      ) : items.length === 0 ? (
        <EmptyState icon={Target} title="No goals" description="Set academic goals for this subject and track progress." action={<Button variant="primary" onClick={() => setEditing({ title: "", completed: false, category: "Academic" })}>Add goal</Button>} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="No matching goals" description="Try a different search term, category, or show completed goals." />
      ) : (
        <div className="space-y-2">
          {filtered.map((g) => {
            const progress = g.completed ? 100 : g.progress ?? 0;
            const due = dueState(g.targetDate);
            return (
              <Card key={g.id} className={cn(due === "overdue" && !g.completed && "border-danger/40")}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <button
                        onClick={() => void toggleCompleted(g)}
                        className="mt-0.5 shrink-0 text-text-muted hover:text-primary"
                        aria-label={g.completed ? `Mark ${g.title} active` : `Mark ${g.title} complete`}
                      >
                        {g.completed ? <CheckCircle2 size={18} className="text-success" /> : <Circle size={18} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className={cn("font-medium", g.completed ? "text-text-muted line-through" : "text-text")}>{g.title}</p>
                          {g.category && <Badge tone="primary">{g.category}</Badge>}
                          <Badge tone={g.completed ? "success" : "default"}>{g.completed ? "Completed" : `${Math.round(progress)}%`}</Badge>
                        </div>
                        {g.description && <p className="mt-0.5 text-sm text-text-muted">{g.description}</p>}
                        <p className={cn("mt-1 text-xs", due === "overdue" && !g.completed ? "font-medium text-danger" : "text-text-muted")}>
                          {g.targetDate ? dueLabel(g.targetDate) : "No target date"}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <ProgressBar value={progress} completed={g.completed} />
                          <span className="w-9 shrink-0 text-right text-xs text-text-muted">{Math.round(progress)}%</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-0.5">
                      <Button variant="ghost" size="icon" aria-label={`Edit ${g.title}`} onClick={() => setEditing(g)}><Pencil size={14} /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${g.title}`} onClick={() => setDeleting(g)}><Trash2 size={14} /></Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit goal" : "Add goal"}
        wide
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={saving || !editing?.title?.trim()}>{saving ? "Saving..." : "Save"}</Button></>}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Description</label><Textarea value={editing?.description || ""} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Category</label><Input list="goal-categories" value={editing?.category || ""} onChange={(e) => setEditing((s) => ({ ...s, category: e.target.value }))} placeholder="Academic, exam prep..." /><datalist id="goal-categories">{CATEGORY_SUGGESTIONS.map((category) => <option key={category} value={category} />)}</datalist></div>
          <div><label className="mb-1 block text-sm font-medium">Target date</label><Input type="date" value={editing?.targetDate || ""} onChange={(e) => setEditing((s) => ({ ...s, targetDate: e.target.value }))} /></div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Progress: {editing?.completed ? 100 : editing?.progress ?? 0}%</label>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={editing?.completed ? 100 : editing?.progress ?? 0}
              onChange={(e) => setEditing((s) => ({ ...s, progress: Number(e.target.value) }))}
              className="w-full accent-[var(--color-primary)]"
              aria-label="Goal progress"
            />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={!!editing?.completed} onChange={(e) => setEditing((s) => ({ ...s, completed: e.target.checked, progress: e.target.checked ? 100 : s?.progress }))} /> Mark as completed</label>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete goal?"
        description={`Delete "${deleting?.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try { await db.deleteAcademicGoal(deleting.id); setDeleting(null); await load(); }
          catch (e) { setError(errorMessage(e)); }
        }}
      />
    </div>
  );
}
