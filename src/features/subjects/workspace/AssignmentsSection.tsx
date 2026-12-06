import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus, Pencil, Trash2, Search, AlertTriangle, Clock, CheckCircle2, Circle, Timer,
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
import { dueLabel, dueState, PRIORITY_RANK, STATUS_RANK } from "../../../lib/records";
import { cn } from "../../../lib/utils";
import type { Assignment } from "../../../types/database";

const statusTone = { not_started: "default", in_progress: "primary", completed: "success" } as const;
const statusLabel = { not_started: "Not started", in_progress: "In progress", completed: "Completed" } as const;
const priorityTone = { low: "default", medium: "warning", high: "danger" } as const;
type SortKey = "due" | "priority" | "status" | "created";

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong. Please try again.";
}

function DueIcon({ due }: { due?: string | null }) {
  const state = dueState(due);
  if (state === "none") return <Clock size={12} className="text-text-faint" />;
  if (state === "overdue") return <AlertTriangle size={12} className="text-danger" />;
  if (state === "today" || state === "soon") return <Timer size={12} className="text-warning" />;
  return <Clock size={12} className="text-text-muted" />;
}

export function AssignmentsSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Assignment> | null>(null);
  const [deleting, setDeleting] = useState<Assignment | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("due");

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await db.listAssignments(subjectId)); setError(null); }
    catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, [subjectId]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!editing?.title?.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await db.saveAssignment({
        id: editing.id,
        subjectId,
        title: editing.title.trim(),
        description: editing.description || undefined,
        dateAssigned: editing.dateAssigned || undefined,
        dueDate: editing.dueDate || undefined,
        status: editing.status || "not_started",
        priority: editing.priority || "medium",
        notes: editing.notes || undefined,
      });
      setEditing(null);
      await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  const changeStatus = async (assignment: Assignment, status: Assignment["status"]) => {
    try {
      await db.saveAssignment({
        id: assignment.id,
        subjectId,
        title: assignment.title,
        description: assignment.description || undefined,
        dateAssigned: assignment.dateAssigned || undefined,
        dueDate: assignment.dueDate || undefined,
        status,
        priority: assignment.priority,
        notes: assignment.notes || undefined,
      });
      await load();
    } catch (e) { setError(errorMessage(e)); }
  };

  const stats = useMemo(() => {
    const active = items.filter((item) => item.status !== "completed");
    return {
      total: items.length,
      active: active.length,
      completed: items.length - active.length,
      overdue: active.filter((item) => dueState(item.dueDate) === "overdue").length,
      dueSoon: active.filter((item) => ["today", "soon"].includes(dueState(item.dueDate))).length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter) return false;
      if (!q) return true;
      return `${item.title} ${item.description ?? ""} ${item.notes ?? ""}`.toLowerCase().includes(q);
    });
    return list.sort((a, b) => {
      switch (sort) {
        case "priority": return (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3) || (a.dueDate ?? "").localeCompare(b.dueDate ?? "");
        case "status": return (STATUS_RANK[a.status] ?? 3) - (STATUS_RANK[b.status] ?? 3) || (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3);
        case "created": return b.createdAt.localeCompare(a.createdAt);
        default: {
          // Soonest real due date first; completed items settle to the bottom.
          if (a.status === "completed" && b.status !== "completed") return 1;
          if (b.status === "completed" && a.status !== "completed") return -1;
          const ad = a.dueDate ?? "9999-12-31";
          const bd = b.dueDate ?? "9999-12-31";
          return ad.localeCompare(bd) || (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3);
        }
      }
    });
  }, [items, query, statusFilter, priorityFilter, sort]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Assignments</h2>
          <p className="text-sm text-text-muted">Prioritize work, watch deadlines, and update status without opening every record.</p>
        </div>
        <Button variant="primary" onClick={() => setEditing({ title: "", status: "not_started", priority: "medium" })}><Plus size={16} /> Add assignment</Button>
      </div>

      {error && <div className="mb-3 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}

      {items.length > 0 && (
        <div className="mb-4 grid gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-xs uppercase tracking-wider text-text-faint">Active</p>
            <p className="mt-0.5 text-xl font-semibold text-text">{stats.active}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-xs uppercase tracking-wider text-text-faint">Completed</p>
            <p className="mt-0.5 text-xl font-semibold text-success">{stats.completed}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-xs uppercase tracking-wider text-text-faint">Due soon</p>
            <p className={cn("mt-0.5 text-xl font-semibold", stats.dueSoon > 0 ? "text-warning" : "text-text")}>{stats.dueSoon}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-xs uppercase tracking-wider text-text-faint">Overdue</p>
            <p className={cn("mt-0.5 text-xl font-semibold", stats.overdue > 0 ? "text-danger" : "text-text")}>{stats.overdue}</p>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search assignments and notes..." className="pl-8" aria-label="Search assignments" />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="md:w-36" aria-label="Filter by status">
            <option value="all">All statuses</option>
            <option value="not_started">Not started</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
          </Select>
          <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="md:w-32" aria-label="Filter by priority">
            <option value="all">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="md:w-40" aria-label="Sort assignments">
            <option value="due">Due date</option>
            <option value="priority">Priority</option>
            <option value="status">Status</option>
            <option value="created">Recently added</option>
          </Select>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-text-muted">Loading assignments...</p>
      ) : items.length === 0 ? (
        <EmptyState icon={Plus} title="No assignments" description="Track assignments, deadlines, and priorities for this subject." action={<Button variant="primary" onClick={() => setEditing({ title: "", status: "not_started", priority: "medium" })}>Add assignment</Button>} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="No matching assignments" description="Try a different search term, status, or priority." />
      ) : (
        <div className="space-y-2">
          {filtered.map((a) => {
            const due = dueState(a.dueDate);
            return (
              <Card key={a.id} className={cn(due === "overdue" && a.status !== "completed" && "border-danger/40")}>
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={cn("font-medium", a.status === "completed" ? "text-text-muted line-through" : "text-text")}>{a.title}</p>
                        <Badge tone={priorityTone[a.priority]}>{a.priority} priority</Badge>
                        <Badge tone={statusTone[a.status]}>{statusLabel[a.status]}</Badge>
                      </div>
                      <p className={cn("mt-1 inline-flex items-center gap-1 text-xs", due === "overdue" && a.status !== "completed" ? "font-medium text-danger" : due === "today" || due === "soon" ? "text-warning" : "text-text-muted")}>
                        <DueIcon due={a.dueDate} /> {dueLabel(a.dueDate)}
                      </p>
                      {a.description && <p className="mt-1.5 text-sm text-text-muted">{a.description}</p>}
                      {a.notes && <p className="mt-1.5 rounded bg-bg-subtle px-2 py-1 text-xs text-text-muted"><span className="font-medium">Notes:</span> {a.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="mr-1 inline-flex overflow-hidden rounded-md border border-border" role="group" aria-label={`Status for ${a.title}`}>
                        {(["not_started", "in_progress", "completed"] as const).map((status) => (
                          <button
                            key={status}
                            type="button"
                            aria-label={`Mark ${statusLabel[status]}`}
                            aria-pressed={a.status === status}
                            title={statusLabel[status]}
                            onClick={() => void changeStatus(a, status)}
                            className={cn("p-1.5", a.status === status ? "bg-primary-soft text-primary" : "bg-surface text-text-muted hover:text-text")}
                          >
                            {status === "completed" ? <CheckCircle2 size={14} /> : status === "in_progress" ? <Timer size={14} /> : <Circle size={14} />}
                          </button>
                        ))}
                      </div>
                      <Button variant="ghost" size="icon" aria-label={`Edit ${a.title}`} onClick={() => setEditing(a)}><Pencil size={14} /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${a.title}`} onClick={() => setDeleting(a)}><Trash2 size={14} /></Button>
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
        title={editing?.id ? "Edit assignment" : "Add assignment"}
        wide
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={saving || !editing?.title?.trim()}>{saving ? "Saving..." : "Save"}</Button></>}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Description</label><Textarea value={editing?.description || ""} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Date assigned</label><Input type="date" value={editing?.dateAssigned || ""} onChange={(e) => setEditing((s) => ({ ...s, dateAssigned: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Due date</label><Input type="date" value={editing?.dueDate || ""} onChange={(e) => setEditing((s) => ({ ...s, dueDate: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Status</label><Select value={editing?.status || "not_started"} onChange={(e) => setEditing((s) => ({ ...s, status: e.target.value as Assignment["status"] }))}><option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Completed</option></Select></div>
          <div><label className="mb-1 block text-sm font-medium">Priority</label><Select value={editing?.priority || "medium"} onChange={(e) => setEditing((s) => ({ ...s, priority: e.target.value as Assignment["priority"] }))}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Notes</label><Textarea value={editing?.notes || ""} onChange={(e) => setEditing((s) => ({ ...s, notes: e.target.value }))} placeholder="Progress notes, next steps, reminders..." /></div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete assignment?"
        description={`Delete "${deleting?.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try { await db.deleteAssignment(deleting.id); setDeleting(null); await load(); }
          catch (e) { setError(errorMessage(e)); }
        }}
      />
    </div>
  );
}
