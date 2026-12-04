import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import { Badge } from "../../../components/ui/Badge";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import type { TeacherFeedback } from "../../../types/database";

export function FeedbackSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<TeacherFeedback[]>([]);
  const [editing, setEditing] = useState<Partial<TeacherFeedback> | null>(null);
  const [deleting, setDeleting] = useState<TeacherFeedback | null>(null);
  const load = useCallback(async () => { setItems(await db.listTeacherFeedback(subjectId)); }, [subjectId]);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    if (!editing?.title?.trim()) return;
    await db.saveTeacherFeedback({ id: editing.id, subjectId, title: editing.title.trim(), content: editing.content || "", teacherName: editing.teacherName || undefined, dateReceived: editing.dateReceived || undefined, improvementSuggestions: editing.improvementSuggestions || undefined, personalResponse: editing.personalResponse || undefined, reviewed: !!editing.reviewed });
    setEditing(null); await load();
  };
  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Teacher Feedback</h2><Button variant="primary" onClick={() => setEditing({ title: "", content: "", reviewed: false })}><Plus size={16} /> Add feedback</Button></div>
      {items.length === 0 ? <EmptyState icon={Plus} title="No feedback" description="Record teacher feedback and improvement suggestions." /> : <div className="space-y-2">{items.map((f) => (
        <div key={f.id} className="rounded-lg border border-border bg-surface p-4"><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><p className="font-medium">{f.title}</p>{f.reviewed && <Badge tone="success">Reviewed</Badge>}</div><p className="text-sm text-text-muted">{f.teacherName || "Teacher"}{f.dateReceived ? ` · ${f.dateReceived}` : ""}</p><p className="mt-2 text-sm whitespace-pre-wrap">{f.content}</p></div><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={() => setEditing(f)}><Pencil size={14} /></Button><Button variant="ghost" size="icon" onClick={() => setDeleting(f)}><Trash2 size={14} /></Button></div></div></div>
      ))}</div>}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit feedback" : "Add feedback"} wide footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={!editing?.title?.trim()}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Teacher</label><Input value={editing?.teacherName || ""} onChange={(e) => setEditing((s) => ({ ...s, teacherName: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Date received</label><Input type="date" value={editing?.dateReceived || ""} onChange={(e) => setEditing((s) => ({ ...s, dateReceived: e.target.value }))} /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Feedback</label><textarea className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm min-h-24" value={editing?.content || ""} onChange={(e) => setEditing((s) => ({ ...s, content: e.target.value }))} /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Improvement suggestions</label><textarea className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" value={editing?.improvementSuggestions || ""} onChange={(e) => setEditing((s) => ({ ...s, improvementSuggestions: e.target.value }))} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!editing?.reviewed} onChange={(e) => setEditing((s) => ({ ...s, reviewed: e.target.checked }))} /> Mark as reviewed</label>
        </div>
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete feedback?" description={`Delete "${deleting?.title}"?`} confirmLabel="Delete" destructive onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) { await db.deleteTeacherFeedback(deleting.id); setDeleting(null); await load(); } }} />
    </div>
  );
}
