import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import { Badge } from "../../../components/ui/Badge";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import type { AcademicGoal } from "../../../types/database";

export function GoalsSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<AcademicGoal[]>([]);
  const [editing, setEditing] = useState<Partial<AcademicGoal> | null>(null);
  const [deleting, setDeleting] = useState<AcademicGoal | null>(null);
  const load = useCallback(async () => { setItems(await db.listAcademicGoals(subjectId)); }, [subjectId]);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    if (!editing?.title?.trim()) return;
    await db.saveAcademicGoal({ id: editing.id, subjectId, title: editing.title.trim(), description: editing.description || undefined, targetDate: editing.targetDate || undefined, completed: !!editing.completed, progress: editing.progress ?? undefined });
    setEditing(null); await load();
  };
  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Academic Goals</h2><Button variant="primary" onClick={() => setEditing({ title: "", completed: false })}><Plus size={16} /> Add goal</Button></div>
      {items.length === 0 ? <EmptyState icon={Plus} title="No goals" description="Set academic goals for this subject and track progress." /> : <div className="space-y-2">{items.map((g) => (
        <div key={g.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4"><div><div className="flex items-center gap-2"><p className="font-medium">{g.title}</p><Badge tone={g.completed ? "success" : "default"}>{g.completed ? "Completed" : "Active"}</Badge></div><p className="text-sm text-text-muted">{g.targetDate ? `Target: ${g.targetDate}` : "No target date"}{g.progress != null ? ` · ${g.progress}%` : ""}</p></div><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={() => setEditing(g)}><Pencil size={14} /></Button><Button variant="ghost" size="icon" onClick={() => setDeleting(g)}><Trash2 size={14} /></Button></div></div>
      ))}</div>}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit goal" : "Add goal"} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={!editing?.title?.trim()}>Save</Button></>}>
        <div className="space-y-3"><div><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} /></div><div><label className="mb-1 block text-sm font-medium">Description</label><textarea className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" value={editing?.description || ""} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} /></div><div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-sm font-medium">Target date</label><Input type="date" value={editing?.targetDate || ""} onChange={(e) => setEditing((s) => ({ ...s, targetDate: e.target.value }))} /></div><div><label className="mb-1 block text-sm font-medium">Progress %</label><Input type="number" min={0} max={100} value={editing?.progress ?? ""} onChange={(e) => setEditing((s) => ({ ...s, progress: e.target.value === "" ? undefined : Number(e.target.value) }))} /></div></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!editing?.completed} onChange={(e) => setEditing((s) => ({ ...s, completed: e.target.checked }))} /> Completed</label></div>
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete goal?" description={`Delete "${deleting?.title}"?`} confirmLabel="Delete" destructive onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) { await db.deleteAcademicGoal(deleting.id); setDeleting(null); await load(); } }} />
    </div>
  );
}
