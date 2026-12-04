import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Award, Upload, Eye, FileText } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import type { Attachment, Certificate } from "../../../types/database";

function isImage(mime?: string | null, name?: string) { return (mime || "").startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(name || ""); }
function isPdf(mime?: string | null, name?: string) { return mime === "application/pdf" || /\.pdf$/i.test(name || ""); }

export function CertificatesSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<Certificate[]>([]);
  const [attachments, setAttachments] = useState<Record<string, Attachment[]>>({});
  const [editing, setEditing] = useState<Partial<Certificate> | null>(null);
  const [deleting, setDeleting] = useState<Certificate | null>(null);
  const [viewer, setViewer] = useState<{ src: string; mime: string; name: string } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const certs = await db.listCertificates(subjectId);
    setItems(certs);
    const entries = await Promise.all(certs.map(async (c) => [c.id, await db.listAttachments("certificate", c.id)] as const));
    setAttachments(Object.fromEntries(entries));
  }, [subjectId]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!editing?.title?.trim()) return;
    await db.saveCertificate({ id: editing.id, subjectId, title: editing.title.trim(), issuingOrganization: editing.issuingOrganization || undefined, dateReceived: editing.dateReceived || undefined, description: editing.description || undefined, achievementCategory: editing.achievementCategory || undefined });
    setEditing(null); await load();
  };

  const upload = async (certId: string, file: File) => {
    setError(null);
    const ok = /\.(png|jpe?g|webp|pdf)$/i.test(file.name);
    if (!ok) { setError("Unsupported format. Use PNG, JPG, JPEG, WebP, or PDF."); return; }
    const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
    await db.importAttachment("certificate", certId, file.name, file.type || undefined, bytes);
    await load();
  };

  const openAttachment = async (a: Attachment) => {
    const data = await db.readAttachmentData(a.id);
    setZoom(1);
    setViewer({ src: `data:${data.mimeType};base64,${data.dataBase64}`, mime: data.mimeType, name: data.originalName });
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Certificates & Achievements</h2><Button variant="primary" onClick={() => setEditing({ title: "" })}><Plus size={16} /> Add achievement</Button></div>
      {error && <div className="mb-3 text-sm text-danger">{error}</div>}
      {items.length === 0 ? <EmptyState icon={Award} title="No certificates yet" description="Record academic achievements and upload certificate images or PDFs." /> : <div className="grid gap-3 md:grid-cols-2">{items.map((c) => (
        <div key={c.id} className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-2"><div><p className="font-medium">{c.title}</p><p className="text-sm text-text-muted">{c.issuingOrganization || "Organization"}{c.dateReceived ? ` · ${c.dateReceived}` : ""}</p>{c.description && <p className="mt-2 text-sm text-text-muted">{c.description}</p>}</div><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={() => setEditing(c)}><Pencil size={14} /></Button><Button variant="ghost" size="icon" onClick={() => setDeleting(c)}><Trash2 size={14} /></Button></div></div>
          <div className="mt-3 border-t border-border pt-3">
            <div className="mb-2 flex items-center justify-between"><p className="text-xs font-medium text-text-muted uppercase tracking-wider">Attachments</p><label className="inline-flex cursor-pointer items-center gap-1 text-xs text-primary hover:underline"><Upload size={12} /> Upload<input type="file" className="hidden" accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(c.id, f); e.currentTarget.value = ""; }} /></label></div>
            <div className="space-y-1">{(attachments[c.id] || []).map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-md bg-bg-subtle px-2 py-1.5 text-sm"><div className="flex items-center gap-2 min-w-0">{isPdf(a.mimeType,a.originalName)?<FileText size={14}/>:<Eye size={14}/>}<span className="truncate">{a.originalName}</span></div><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={() => void openAttachment(a)}>View</Button><Button variant="ghost" size="sm" onClick={async () => { await db.deleteAttachment(a.id); await load(); }}>Remove</Button></div></div>
            ))}{(attachments[c.id] || []).length === 0 && <p className="text-xs text-text-faint">No files uploaded.</p>}</div>
          </div>
        </div>
      ))}</div>}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit achievement" : "Add achievement"} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={!editing?.title?.trim()}>Save</Button></>}>
        <div className="space-y-3">
          <div><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Issuing organization</label><Input value={editing?.issuingOrganization || ""} onChange={(e) => setEditing((s) => ({ ...s, issuingOrganization: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Date received</label><Input type="date" value={editing?.dateReceived || ""} onChange={(e) => setEditing((s) => ({ ...s, dateReceived: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Category</label><Input value={editing?.achievementCategory || ""} onChange={(e) => setEditing((s) => ({ ...s, achievementCategory: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Description</label><textarea className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" value={editing?.description || ""} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} /></div>
        </div>
      </Modal>

      <Modal open={!!viewer} onClose={() => setViewer(null)} title={viewer?.name || "Certificate viewer"} wide footer={<div className="flex gap-2">{isImage(viewer?.mime, viewer?.name) && <><Button variant="ghost" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>Zoom out</Button><Button variant="ghost" onClick={() => setZoom((z) => Math.min(3, z + 0.25))}>Zoom in</Button></>}<Button onClick={() => setViewer(null)}>Close</Button></div>}>
        {viewer && (isImage(viewer.mime, viewer.name) ? (
          <div className="overflow-auto max-h-[70vh] rounded-md border border-border bg-bg-subtle p-2"><img src={viewer.src} alt={viewer.name} style={{ transform: `scale(${zoom})`, transformOrigin: "top left" }} className="max-w-none" /></div>
        ) : isPdf(viewer.mime, viewer.name) ? (
          <iframe src={viewer.src} title={viewer.name} className="w-full h-[70vh] rounded-md border border-border" />
        ) : (
          <p className="text-sm text-text-muted">Preview not available for this file type.</p>
        ))}
      </Modal>

      <ConfirmDialog open={!!deleting} title="Delete achievement?" description={`Delete "${deleting?.title}"? Uploaded files metadata will be removed; attachment files in app storage should also be cleaned up in future.`} confirmLabel="Delete" destructive onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) { await db.deleteCertificate(deleting.id); setDeleting(null); await load(); } }} />
    </div>
  );
}
