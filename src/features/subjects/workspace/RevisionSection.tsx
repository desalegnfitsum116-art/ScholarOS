import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus, Pencil, Trash2, CheckCircle2, Circle, Pin, PinOff, Search,
  ListChecks, X,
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
import { cn } from "../../../lib/utils";
import type { RevisionChecklistItem, RevisionTopic } from "../../../types/database";

type SortKey = "incomplete" | "completed" | "newest";

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong. Please try again.";
}

function checklistProgress(checklist: RevisionChecklistItem[]): number | null {
  if (checklist.length === 0) return null;
  return (checklist.filter((item) => item.done).length / checklist.length) * 100;
}

function ProgressBar({ value, tone }: { value: number; tone?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-muted">
      <div className={cn("h-full rounded-full transition-all", tone ?? "bg-primary")} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function RevisionSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<RevisionTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<RevisionTopic> | null>(null);
  const [deleting, setDeleting] = useState<RevisionTopic | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("incomplete");

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await db.listRevisionTopics(subjectId)); setError(null); }
    catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, [subjectId]);
  useEffect(() => { void load(); }, [load]);

  const persist = async (topic: RevisionTopic, patch: Partial<RevisionTopic>) => {
    try {
      await db.saveRevisionTopic({
        id: topic.id,
        subjectId,
        title: patch.title ?? topic.title,
        description: (patch.description ?? topic.description) || undefined,
        completed: patch.completed ?? topic.completed,
        isPinned: patch.isPinned ?? topic.isPinned,
        checklist: patch.checklist ?? topic.checklist,
      });
      await load();
    } catch (e) { setError(errorMessage(e)); }
  };

  const save = async () => {
    if (!editing?.title?.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await db.saveRevisionTopic({
        id: editing.id,
        subjectId,
        title: editing.title.trim(),
        description: editing.description || undefined,
        completed: !!editing.completed,
        isPinned: !!editing.isPinned,
        checklist: editing.checklist ?? [],
      });
      setEditing(null);
      await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  const toggleChecklistItem = (topic: RevisionTopic, itemId: string) => {
    const checklist = topic.checklist.map((item) => (item.id === itemId ? { ...item, done: !item.done } : item));
    void persist(topic, { checklist });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (statusFilter === "incomplete" && item.completed) return false;
      if (statusFilter === "completed" && !item.completed) return false;
      if (statusFilter === "pinned" && !item.isPinned) return false;
      if (!q) return true;
      return `${item.title} ${item.description ?? ""} ${item.checklist.map((c) => c.text).join(" ")}`.toLowerCase().includes(q);
    });
    return list.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      if (sort === "completed") return Number(b.completed) - Number(a.completed);
      if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
      return Number(a.completed) - Number(b.completed) || b.createdAt.localeCompare(a.createdAt);
    });
  }, [items, query, statusFilter, sort]);

  const summary = useMemo(() => {
    const total = items.length;
    const completed = items.filter((item) => item.completed).length;
    const checklistTotal = items.reduce((sum, item) => sum + item.checklist.length, 0);
    const checklistDone = items.reduce((sum, item) => sum + item.checklist.filter((c) => c.done).length, 0);
    return { total, completed, checklistTotal, checklistDone };
  }, [items]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Revision &amp; Study</h2>
          <p className="text-sm text-text-muted">Break topics into checklists, pin priority areas, and track revision progress.</p>
        </div>
        <Button variant="primary" onClick={() => setEditing({ title: "", completed: false, isPinned: false, checklist: [] })}><Plus size={16} /> Add topic</Button>
      </div>

      {error && <div className="mb-3 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}

      {items.length > 0 && (
        <div className="mb-4 rounded-lg border border-border bg-surface p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium text-text">Overall revision progress</span>
            <span className="text-text-muted">{summary.completed}/{summary.total} topics · {summary.checklistDone}/{summary.checklistTotal} checklist items</span>
          </div>
          <ProgressBar value={summary.total ? (summary.completed / summary.total) * 100 : 0} />
        </div>
      )}

      {items.length > 0 && (
        <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search topics and checklist items..." className="pl-8" aria-label="Search revision topics" />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="md:w-40" aria-label="Filter revision topics">
            <option value="all">All topics</option>
            <option value="incomplete">In progress</option>
            <option value="completed">Completed</option>
            <option value="pinned">Pinned</option>
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="md:w-40" aria-label="Sort revision topics">
            <option value="incomplete">Incomplete first</option>
            <option value="completed">Completed first</option>
            <option value="newest">Newest first</option>
          </Select>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-text-muted">Loading revision topics...</p>
      ) : items.length === 0 ? (
        <EmptyState icon={ListChecks} title="No revision topics" description="Organize revision topics, build checklists, and track completion." action={<Button variant="primary" onClick={() => setEditing({ title: "", completed: false, isPinned: false, checklist: [] })}>Add topic</Button>} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="No matching topics" description="Try a different search term or filter." />
      ) : (
        <div className="space-y-2">
          {filtered.map((t) => {
            const progress = checklistProgress(t.checklist);
            return (
              <Card key={t.id} className={cn(t.isPinned && "border-primary/40")}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <button
                        onClick={() => void persist(t, { completed: !t.completed })}
                        className="mt-0.5 shrink-0 text-text-muted hover:text-primary"
                        aria-label={t.completed ? `Mark ${t.title} incomplete` : `Mark ${t.title} complete`}
                      >
                        {t.completed ? <CheckCircle2 size={18} className="text-success" /> : <Circle size={18} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {t.isPinned && <Pin size={12} className="text-primary" />}
                          <p className={cn("font-medium", t.completed ? "text-text-muted line-through" : "text-text")}>{t.title}</p>
                          {progress != null && <Badge tone={progress === 100 ? "success" : "default"}>{Math.round(progress)}%</Badge>}
                        </div>
                        {t.description && <p className="mt-0.5 whitespace-pre-wrap text-sm text-text-muted">{t.description}</p>}
                        {t.checklist.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {progress != null && <ProgressBar value={progress} tone={progress === 100 ? "bg-success" : "bg-primary"} />}
                            <ul className="mt-1.5 space-y-0.5">
                              {t.checklist.map((item) => (
                                <li key={item.id}>
                                  <button
                                    type="button"
                                    onClick={() => toggleChecklistItem(t, item.id)}
                                    className="flex w-full items-start gap-1.5 text-left text-sm"
                                  >
                                    {item.done ? <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-success" /> : <Circle size={13} className="mt-0.5 shrink-0 text-text-faint" />}
                                    <span className={cn(item.done ? "text-text-muted line-through" : "text-text")}>{item.text}</span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col gap-0.5">
                      <Button variant="ghost" size="icon" aria-label={t.isPinned ? `Unpin ${t.title}` : `Pin ${t.title}`} onClick={() => void persist(t, { isPinned: !t.isPinned })}>
                        {t.isPinned ? <PinOff size={14} /> : <Pin size={14} />}
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={`Edit ${t.title}`} onClick={() => setEditing(t)}><Pencil size={14} /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${t.title}`} onClick={() => setDeleting(t)}><Trash2 size={14} /></Button>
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
        title={editing?.id ? "Edit revision topic" : "Add revision topic"}
        wide
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={saving || !editing?.title?.trim()}>{saving ? "Saving..." : "Save"}</Button></>}
      >
        <div className="space-y-3">
          <div><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Description / notes</label><Textarea value={editing?.description || ""} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} /></div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-sm font-medium">Checklist</label>
              <Button variant="ghost" size="sm" onClick={() => setEditing((s) => ({ ...s, checklist: [...(s?.checklist ?? []), { id: uid(), text: "", done: false }] }))}><Plus size={13} /> Add item</Button>
            </div>
            <div className="space-y-1.5">
              {(editing?.checklist ?? []).map((item, index) => (
                <div key={item.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={(e) => setEditing((s) => ({ ...s, checklist: (s?.checklist ?? []).map((c, i) => i === index ? { ...c, done: e.target.checked } : c) }))}
                    aria-label={`Mark checklist item ${index + 1} done`}
                  />
                  <Input
                    value={item.text}
                    placeholder={`Checklist item ${index + 1}`}
                    onChange={(e) => setEditing((s) => ({ ...s, checklist: (s?.checklist ?? []).map((c, i) => i === index ? { ...c, text: e.target.value } : c) }))}
                  />
                  <Button variant="ghost" size="icon" aria-label={`Remove checklist item ${index + 1}`} onClick={() => setEditing((s) => ({ ...s, checklist: (s?.checklist ?? []).filter((_, i) => i !== index) }))}><X size={14} /></Button>
                </div>
              ))}
              {(editing?.checklist ?? []).length === 0 && <p className="text-xs text-text-faint">No checklist items yet. Add items to break this topic down.</p>}
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!editing?.completed} onChange={(e) => setEditing((s) => ({ ...s, completed: e.target.checked }))} /> Completed</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!editing?.isPinned} onChange={(e) => setEditing((s) => ({ ...s, isPinned: e.target.checked }))} /> Pinned</label>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete topic?"
        description={`Delete "${deleting?.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try { await db.deleteRevisionTopic(deleting.id); setDeleting(null); await load(); }
          catch (e) { setError(errorMessage(e)); }
        }}
      />
    </div>
  );
}
