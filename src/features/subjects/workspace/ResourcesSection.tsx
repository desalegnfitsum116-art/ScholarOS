import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, ExternalLink } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import type { Resource } from "../../../types/database";

export function ResourcesSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<Resource[]>([]);
  const [editing, setEditing] = useState<Partial<Resource> | null>(null);
  const [deleting, setDeleting] = useState<Resource | null>(null);
  const load = useCallback(async () => { setItems(await db.listResources(subjectId)); }, [subjectId]);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    if (!editing?.title?.trim()) return;
    await db.saveResource({ id: editing.id, subjectId, title: editing.title.trim(), description: editing.description || undefined, resourceType: editing.resourceType || "link", url: editing.url || undefined, personalComments: editing.personalComments || undefined });
    setEditing(null); await load();
  };
  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Resources</h2><Button variant="primary" onClick={() => setEditing({ title: "", resourceType: "link" })}><Plus size={16} /> Add resource</Button></div>
      {items.length === 0 ? <EmptyState icon={Plus} title="No resources" description="Save links, references, and study materials for this subject." /> : <div className="space-y-2">{items.map((r) => (
        <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4"><div className="min-w-0"><p className="font-medium">{r.title}</p><p className="text-sm text-text-muted">{r.resourceType}{r.url ? ` · ${r.url}` : ""}</p></div><div className="flex gap-1">{r.url && <Button variant="ghost" size="icon" onClick={() => window.open(r.url!, "_blank")}><ExternalLink size={14} /></Button>}<Button variant="ghost" size="icon" onClick={() => setEditing(r)}><Pencil size={14} /></Button><Button variant="ghost" size="icon" onClick={() => setDeleting(r)}><Trash2 size={14} /></Button></div></div>
      ))}</div>}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit resource" : "Add resource"} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={!editing?.title?.trim()}>Save</Button></>}>
        <div className="space-y-3">
          <div><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Type</label><select className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm" value={editing?.resourceType || "link"} onChange={(e) => setEditing((s) => ({ ...s, resourceType: e.target.value }))}><option value="link">Link</option><option value="pdf">PDF</option><option value="image">Image</option><option value="document">Document</option><option value="presentation">Presentation</option><option value="note">Note</option><option value="other">Other</option></select></div>
          <div><label className="mb-1 block text-sm font-medium">URL / reference</label><Input value={editing?.url || ""} onChange={(e) => setEditing((s) => ({ ...s, url: e.target.value }))} placeholder="https://..." /></div>
          <div><label className="mb-1 block text-sm font-medium">Description</label><textarea className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" value={editing?.description || ""} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} /></div>
        </div>
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete resource?" description={`Delete "${deleting?.title}"?`} confirmLabel="Delete" destructive onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) { await db.deleteResource(deleting.id); setDeleting(null); await load(); } }} />
    </div>
  );
}
