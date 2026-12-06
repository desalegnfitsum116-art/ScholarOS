import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus, Pencil, Trash2, Search, MessageSquare, CheckCircle2, Circle, Lightbulb, Reply,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { Textarea } from "../../../components/ui/Textarea";
import { Modal } from "../../../components/ui/Modal";
import { Badge } from "../../../components/ui/Badge";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import { formatDateTime } from "../../../lib/records";
import { cn } from "../../../lib/utils";
import type { TeacherFeedback } from "../../../types/database";

const CATEGORY_SUGGESTIONS = ["General", "Assignment", "Test", "Behaviour", "Improvement", "Praise"];
type SortKey = "newest" | "oldest" | "unreviewed";

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong. Please try again.";
}

export function FeedbackSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<TeacherFeedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<TeacherFeedback> | null>(null);
  const [deleting, setDeleting] = useState<TeacherFeedback | null>(null);
  const [responding, setResponding] = useState<TeacherFeedback | null>(null);
  const [responseDraft, setResponseDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [reviewFilter, setReviewFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("newest");

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await db.listTeacherFeedback(subjectId)); setError(null); }
    catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, [subjectId]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!editing?.title?.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await db.saveTeacherFeedback({
        id: editing.id,
        subjectId,
        title: editing.title.trim(),
        content: editing.content || "",
        teacherName: editing.teacherName || undefined,
        dateReceived: editing.dateReceived || undefined,
        improvementSuggestions: editing.improvementSuggestions || undefined,
        personalResponse: editing.personalResponse || undefined,
        reviewed: !!editing.reviewed,
        category: editing.category || undefined,
      });
      setEditing(null);
      await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  const toggleReviewed = async (feedback: TeacherFeedback) => {
    try {
      await db.saveTeacherFeedback({
        id: feedback.id,
        subjectId,
        title: feedback.title,
        content: feedback.content,
        teacherName: feedback.teacherName || undefined,
        dateReceived: feedback.dateReceived || undefined,
        improvementSuggestions: feedback.improvementSuggestions || undefined,
        personalResponse: feedback.personalResponse || undefined,
        reviewed: !feedback.reviewed,
        category: feedback.category || undefined,
      });
      await load();
    } catch (e) { setError(errorMessage(e)); }
  };

  const openRespond = (feedback: TeacherFeedback) => {
    setResponding(feedback);
    setResponseDraft(feedback.personalResponse ?? "");
  };

  const saveResponse = async () => {
    if (!responding) return;
    setSaving(true);
    setError(null);
    try {
      await db.saveTeacherFeedback({
        id: responding.id,
        subjectId,
        title: responding.title,
        content: responding.content,
        teacherName: responding.teacherName || undefined,
        dateReceived: responding.dateReceived || undefined,
        improvementSuggestions: responding.improvementSuggestions || undefined,
        personalResponse: responseDraft,
        reviewed: true,
        category: responding.category || undefined,
      });
      setResponding(null);
      await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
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
      if (categoryFilter !== "all" && (item.category?.trim() || "") !== categoryFilter) return false;
      if (reviewFilter === "reviewed" && !item.reviewed) return false;
      if (reviewFilter === "unreviewed" && item.reviewed) return false;
      if (!q) return true;
      return `${item.title} ${item.content} ${item.teacherName ?? ""} ${item.improvementSuggestions ?? ""} ${item.personalResponse ?? ""}`
        .toLowerCase()
        .includes(q);
    });
    return list.sort((a, b) => {
      if (sort === "unreviewed") return Number(a.reviewed) - Number(b.reviewed) || (b.dateReceived ?? "").localeCompare(a.dateReceived ?? "");
      const ad = a.dateReceived ?? "";
      const bd = b.dateReceived ?? "";
      return sort === "oldest" ? ad.localeCompare(bd) : bd.localeCompare(ad);
    });
  }, [items, query, categoryFilter, reviewFilter, sort]);

  const unreviewed = items.filter((item) => !item.reviewed).length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Teacher Feedback</h2>
          <p className="text-sm text-text-muted">Capture feedback, track what you have reviewed, and write your own response. {unreviewed > 0 && <span className="font-medium text-warning">{unreviewed} awaiting review.</span>}</p>
        </div>
        <Button variant="primary" onClick={() => setEditing({ title: "", content: "", reviewed: false, category: "General" })}><Plus size={16} /> Add feedback</Button>
      </div>

      {error && <div className="mb-3 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}

      {items.length > 0 && (
        <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search feedback, teachers, responses..." className="pl-8" aria-label="Search feedback" />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="md:w-40" aria-label="Filter by category">
            <option value="all">All categories</option>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </Select>
          <Select value={reviewFilter} onChange={(e) => setReviewFilter(e.target.value)} className="md:w-36" aria-label="Filter by review status">
            <option value="all">All feedback</option>
            <option value="unreviewed">To review</option>
            <option value="reviewed">Reviewed</option>
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="md:w-36" aria-label="Sort feedback">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="unreviewed">To review first</option>
          </Select>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-text-muted">Loading feedback...</p>
      ) : items.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No feedback" description="Record teacher feedback and improvement suggestions to revisit later." action={<Button variant="primary" onClick={() => setEditing({ title: "", content: "", reviewed: false, category: "General" })}>Add feedback</Button>} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="No matching feedback" description="Try a different search term, category, or review filter." />
      ) : (
        <div className="space-y-2">
          {filtered.map((f) => (
            <div key={f.id} className={cn("rounded-lg border bg-surface p-4", f.reviewed ? "border-border" : "border-warning/40")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-text">{f.title}</p>
                    {f.category && <Badge tone="primary">{f.category}</Badge>}
                    <Badge tone={f.reviewed ? "success" : "warning"}>{f.reviewed ? "Reviewed" : "To review"}</Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-text-muted">{f.teacherName || "Teacher"}{f.dateReceived ? ` · ${f.dateReceived}` : ""}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-text">{f.content}</p>
                  {f.improvementSuggestions && (
                    <div className="mt-2 rounded-md border border-border bg-bg-subtle px-3 py-2">
                      <p className="flex items-center gap-1 text-xs font-medium text-text-muted"><Lightbulb size={12} /> Improvement suggestions</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-text-muted">{f.improvementSuggestions}</p>
                    </div>
                  )}
                  {f.personalResponse ? (
                    <div className="mt-2 rounded-md border border-primary/20 bg-primary-soft/40 px-3 py-2">
                      <p className="flex items-center gap-1 text-xs font-medium text-primary"><Reply size={12} /> My response</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-text">{f.personalResponse}</p>
                    </div>
                  ) : (
                    <button className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline" onClick={() => openRespond(f)}><Reply size={12} /> Add your response</button>
                  )}
                  <p className="mt-2 text-[11px] text-text-faint">Updated {formatDateTime(f.updatedAt)}</p>
                </div>
                <div className="flex shrink-0 flex-col gap-0.5">
                  <Button variant="ghost" size="icon" aria-label={f.reviewed ? `Mark ${f.title} unreviewed` : `Mark ${f.title} reviewed`} onClick={() => void toggleReviewed(f)}>
                    {f.reviewed ? <CheckCircle2 size={15} className="text-success" /> : <Circle size={15} />}
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Respond to ${f.title}`} onClick={() => openRespond(f)}><Reply size={14} /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Edit ${f.title}`} onClick={() => setEditing(f)}><Pencil size={14} /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${f.title}`} onClick={() => setDeleting(f)}><Trash2 size={14} /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit feedback" : "Add feedback"}
        wide
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={saving || !editing?.title?.trim()}>{saving ? "Saving..." : "Save"}</Button></>}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Teacher</label><Input value={editing?.teacherName || ""} onChange={(e) => setEditing((s) => ({ ...s, teacherName: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Date received</label><Input type="date" value={editing?.dateReceived || ""} onChange={(e) => setEditing((s) => ({ ...s, dateReceived: e.target.value }))} /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Category</label><Input list="feedback-categories" value={editing?.category || ""} onChange={(e) => setEditing((s) => ({ ...s, category: e.target.value }))} placeholder="General, assignment, test..." /><datalist id="feedback-categories">{CATEGORY_SUGGESTIONS.map((category) => <option key={category} value={category} />)}</datalist></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Feedback</label><Textarea className="min-h-24" value={editing?.content || ""} onChange={(e) => setEditing((s) => ({ ...s, content: e.target.value }))} /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Improvement suggestions</label><Textarea value={editing?.improvementSuggestions || ""} onChange={(e) => setEditing((s) => ({ ...s, improvementSuggestions: e.target.value }))} /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">My response</label><Textarea value={editing?.personalResponse || ""} onChange={(e) => setEditing((s) => ({ ...s, personalResponse: e.target.value }))} placeholder="What you will do in response to this feedback..." /></div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={!!editing?.reviewed} onChange={(e) => setEditing((s) => ({ ...s, reviewed: e.target.checked }))} /> Mark as reviewed</label>
        </div>
      </Modal>

      <Modal
        open={!!responding}
        onClose={() => setResponding(null)}
        title="Your response"
        description={responding ? `Respond to "${responding.title}"` : undefined}
        footer={<><Button variant="ghost" onClick={() => setResponding(null)}>Cancel</Button><Button variant="primary" onClick={() => void saveResponse()} disabled={saving}>{saving ? "Saving..." : "Save response"}</Button></>}
      >
        <Textarea className="min-h-32" value={responseDraft} onChange={(e) => setResponseDraft(e.target.value)} placeholder="How will you act on this feedback?" autoFocus />
        <p className="mt-2 text-xs text-text-faint">Saving a response also marks this feedback as reviewed.</p>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete feedback?"
        description={`Delete "${deleting?.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try { await db.deleteTeacherFeedback(deleting.id); setDeleting(null); await load(); }
          catch (e) { setError(errorMessage(e)); }
        }}
      />
    </div>
  );
}
