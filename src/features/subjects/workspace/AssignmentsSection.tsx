import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import { Badge } from "../../../components/ui/Badge";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import type { Assignment } from "../../../types/database";

const statusTone = { not_started: "default", in_progress: "primary", completed: "success" } as const;
const statusLabel = { not_started: "Not started", in_progress: "In progress", completed: "Completed" } as const;

export function AssignmentsSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<Assignment[]>([]);
  const [editing, setEditing] = useState<Partial<Assignment> | null>(null);
  const [deleting, setDeleting] = useState<Assignment | null>(null);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => { setItems(await db.listAssignments(subjectId)); }, [subjectId]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!editing?.title?.trim()) return;
    setSaving(true);
    try {
      await db.saveAssignment({ id: editing.id, subjectId, title: editing.title.trim(), description: editing.description || undefined, dateAssigned: editing.dateAssigned || undefined, dueDate: editing.dueDate || undefined, status: editing.status || "not_started", priority: editing.priority || "medium", notes: editing.notes || undefined });
      setEditing(null); await load();
    } finally { setSaving(false); }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Assignments</h2><Button variant="primary" onClick={() => setEditing({ title: "", status: "not_started", priority: "medium" })}><Plus size={16} /> Add assignment</Button></div>
      {items.length === 0 ? <EmptyState icon={Plus} title="No assignments" description="Track assignments for this subject." /> : (
        <div className="space-y-2">
          {items.map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4">
              <div className="min-w-0"><p className="font-medium">{a.title}</p><p className="text-sm text-text-muted">{a.dueDate ? `Due ${a.dueDate}` : "No due date"} · {a.priority} priority</p></div>
              <div className="flex items-center gap-2"><Badge tone={statusTone[a.status]}>{statusLabel[a.status]}</Badge><Button variant="ghost" size="icon" onClick={() => setEditing(a)}><Pencil size={14} /></Button><Button variant="ghost" size="icon" onClick={() => setDeleting(a)}><Trash2 size={14} /></Button></div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit assignment" : "Add assignment"} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={saving || !editing?.title?.trim()}>Save</Button></>}>
        <div className="space-y-3">
          <div><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Description</label><textarea className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" value={editing?.description || ""} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-sm font-medium">Date assigned</label><Input type="date" value={editing?.dateAssigned || ""} onChange={(e) => setEditing((s) => ({ ...s, dateAssigned: e.target.value }))} /></div>
            <div><label className="mb-1 block text-sm font-medium">Due date</label><Input type="date" value={editing?.dueDate || ""} onChange={(e) => setEditing((s) => ({ ...s, dueDate: e.target.value }))} /></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-sm font-medium">Status</label><select className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm" value={editing?.status || "not_started"} onChange={(e) => setEditing((s) => ({ ...s, status: e.target.value as Assignment["status"] }))}><option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></div>
            <div><label className="mb-1 block text-sm font-medium">Priority</label><select className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm" value={editing?.priority || "medium"} onChange={(e) => setEditing((s) => ({ ...s, priority: e.target.value as Assignment["priority"] }))}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></div>
          </div>
        </div>
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete assignment?" description={`Delete "${deleting?.title}"?`} confirmLabel="Delete" destructive onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) { await db.deleteAssignment(deleting.id); setDeleting(null); await load(); } }} />
    </div>
  );
}
