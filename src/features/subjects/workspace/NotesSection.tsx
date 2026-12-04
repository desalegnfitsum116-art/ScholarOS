import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Pin, PinOff } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card, CardContent } from "../../../components/ui/Card";
import { Input } from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import type { Note } from "../../../types/database";

export function NotesSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Note> | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await db.listNotes(subjectId)); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : String((e as any)?.message || e)); }
    finally { setLoading(false); }
  }, [subjectId]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!editing?.title?.trim()) return;
    setSaving(true);
    try {
      await db.saveNote({ id: editing.id, subjectId, title: editing.title.trim(), content: editing.content || "", isPinned: !!editing.isPinned });
      setEditing(null); await load();
    } catch (e) { setError(String((e as any)?.message || e)); } finally { setSaving(false); }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Notes</h2><Button variant="primary" onClick={() => setEditing({ title: "", content: "", isPinned: false })}><Plus size={16} /> New note</Button></div>
      {error && <div className="mb-3 text-sm text-danger">{error}</div>}
      {loading ? <p className="text-sm text-text-muted">Loading...</p> : items.length === 0 ? <EmptyState icon={Plus} title="No notes yet" description="Create notes for this subject to keep your study material organized." action={<Button variant="primary" onClick={() => setEditing({ title: "", content: "", isPinned: false })}>Create note</Button>} /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((n) => (
            <Card key={n.id}><CardContent className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><div className="flex items-center gap-2">{n.isPinned && <Pin size={14} className="text-primary" />}<p className="font-medium truncate">{n.title}</p></div><p className="mt-1 text-sm text-text-muted line-clamp-3 whitespace-pre-wrap">{n.content || "No content"}</p></div>
                <div className="flex gap-1 shrink-0">
                  <Button variant="ghost" size="icon" aria-label="Toggle pin" onClick={async () => { await db.saveNote({ id: n.id, subjectId, title: n.title, content: n.content, isPinned: !n.isPinned }); await load(); }}>{n.isPinned ? <PinOff size={14} /> : <Pin size={14} />}</Button>
                  <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(n)}><Pencil size={14} /></Button>
                  <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => setDeleting(n)}><Trash2 size={14} /></Button>
                </div>
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit note" : "New note"} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={saving || !editing?.title?.trim()}>{saving ? "Saving..." : "Save"}</Button></>}>
        <div className="space-y-3">
          <div><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Content</label><textarea className="min-h-40 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" value={editing?.content || ""} onChange={(e) => setEditing((s) => ({ ...s, content: e.target.value }))} placeholder="Write your note..." /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!editing?.isPinned} onChange={(e) => setEditing((s) => ({ ...s, isPinned: e.target.checked }))} /> Pin this note</label>
        </div>
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete note?" description={`Delete "${deleting?.title}"? This cannot be undone.`} confirmLabel="Delete" destructive onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) { await db.deleteNote(deleting.id); setDeleting(null); await load(); } }} />
    </div>
  );
}
