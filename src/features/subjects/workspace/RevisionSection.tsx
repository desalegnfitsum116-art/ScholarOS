import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, CheckCircle2, Circle } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import type { RevisionTopic } from "../../../types/database";

export function RevisionSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<RevisionTopic[]>([]);
  const [editing, setEditing] = useState<Partial<RevisionTopic> | null>(null);
  const [deleting, setDeleting] = useState<RevisionTopic | null>(null);
  const load = useCallback(async () => { setItems(await db.listRevisionTopics(subjectId)); }, [subjectId]);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    if (!editing?.title?.trim()) return;
    await db.saveRevisionTopic({ id: editing.id, subjectId, title: editing.title.trim(), description: editing.description || undefined, completed: !!editing.completed });
    setEditing(null); await load();
  };
  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Revision & Study Materials</h2><Button variant="primary" onClick={() => setEditing({ title: "", completed: false })}><Plus size={16} /> Add topic</Button></div>
      {items.length === 0 ? <EmptyState icon={CheckCircle2} title="No revision topics" description="Organize revision topics and track completion." /> : <div className="space-y-2">{items.map((t) => (
        <div key={t.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4"><div className="flex items-start gap-3"><button onClick={async () => { await db.saveRevisionTopic({ id: t.id, subjectId, title: t.title, description: t.description || undefined, completed: !t.completed }); await load(); }} className="mt-0.5 text-text-muted hover:text-primary">{t.completed ? <CheckCircle2 size={18} className="text-success" /> : <Circle size={18} />}</button><div><p className={`font-medium ${t.completed ? "line-through text-text-muted" : ""}`}>{t.title}</p>{t.description && <p className="text-sm text-text-muted">{t.description}</p>}</div></div><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={() => setEditing(t)}><Pencil size={14} /></Button><Button variant="ghost" size="icon" onClick={() => setDeleting(t)}><Trash2 size={14} /></Button></div></div>
      ))}</div>}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit topic" : "Add topic"} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={!editing?.title?.trim()}>Save</Button></>}>
        <div className="space-y-3"><div><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} /></div><div><label className="mb-1 block text-sm font-medium">Description / notes</label><textarea className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" value={editing?.description || ""} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} /></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!editing?.completed} onChange={(e) => setEditing((s) => ({ ...s, completed: e.target.checked }))} /> Completed</label></div>
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete topic?" description={`Delete "${deleting?.title}"?`} confirmLabel="Delete" destructive onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) { await db.deleteRevisionTopic(deleting.id); setDeleting(null); await load(); } }} />
    </div>
  );
}
