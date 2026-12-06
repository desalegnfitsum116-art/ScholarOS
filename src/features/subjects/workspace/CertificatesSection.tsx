import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus, Pencil, Trash2, Award, Upload, Eye, FileText, Search, Download, X,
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
import { formatDateTime } from "../../../lib/records";
import type { Attachment, Certificate } from "../../../types/database";

const CATEGORY_SUGGESTIONS = ["Academic", "Competition", "Leadership", "Service", "Arts", "Sports", "Other"];
const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;

function isImage(mime?: string | null, name?: string) { return (mime || "").startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(name || ""); }
function isPdf(mime?: string | null, name?: string) { return mime === "application/pdf" || /\.pdf$/i.test(name || ""); }

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong. Please try again.";
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type SortKey = "date-desc" | "date-asc" | "title";

export function CertificatesSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<Certificate[]>([]);
  const [attachments, setAttachments] = useState<Record<string, Attachment[]>>({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Certificate> | null>(null);
  const [deleting, setDeleting] = useState<Certificate | null>(null);
  const [viewer, setViewer] = useState<{ src: string; mime: string; name: string } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("date-desc");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const certs = await db.listCertificates(subjectId);
      setItems(certs);
      const entries = await Promise.all(
        certs.map(async (c) => [c.id, await db.listAttachments("certificate", c.id)] as const),
      );
      setAttachments(Object.fromEntries(entries));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [subjectId]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!editing?.title?.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await db.saveCertificate({
        id: editing.id,
        subjectId,
        title: editing.title.trim(),
        issuingOrganization: editing.issuingOrganization || undefined,
        dateReceived: editing.dateReceived || undefined,
        description: editing.description || undefined,
        achievementCategory: editing.achievementCategory || undefined,
      });
      setEditing(null);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const upload = async (certId: string, file: File) => {
    setError(null);
    const ok = /\.(png|jpe?g|webp|gif|pdf)$/i.test(file.name);
    if (!ok) {
      setError("Unsupported format. Use PNG, JPG, JPEG, WebP, GIF, or PDF.");
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setError("That file is larger than 15 MB. Please upload a smaller certificate file.");
      return;
    }
    setUploadingId(certId);
    try {
      const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
      await db.importAttachment("certificate", certId, file.name, file.type || undefined, bytes);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploadingId(null);
    }
  };

  const openAttachment = async (a: Attachment) => {
    try {
      const data = await db.readAttachmentData(a.id);
      setZoom(1);
      setViewer({ src: `data:${data.mimeType};base64,${data.dataBase64}`, mime: data.mimeType, name: data.originalName });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      const category = item.achievementCategory?.trim();
      if (category) set.add(category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (categoryFilter !== "all" && (item.achievementCategory?.trim() || "") !== categoryFilter) return false;
      if (!q) return true;
      return `${item.title} ${item.issuingOrganization ?? ""} ${item.description ?? ""} ${item.achievementCategory ?? ""}`
        .toLowerCase()
        .includes(q);
    });
    return list.sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title);
      const ad = a.dateReceived ?? "";
      const bd = b.dateReceived ?? "";
      return sort === "date-asc" ? ad.localeCompare(bd) : bd.localeCompare(ad);
    });
  }, [items, query, categoryFilter, sort]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Certificates &amp; Achievements</h2>
          <p className="text-sm text-text-muted">Record achievements and attach certificate images or PDFs. Everything here flows into your Academic Portfolio.</p>
        </div>
        <Button variant="primary" onClick={() => setEditing({ title: "" })}>
          <Plus size={16} /> Add achievement
        </Button>
      </div>

      {error && <div className="mb-3 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}

      {items.length > 0 && (
        <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search achievements, organizations, categories..." className="pl-8" aria-label="Search certificates" />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="md:w-44" aria-label="Filter by category">
            <option value="all">All categories</option>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="md:w-40" aria-label="Sort certificates">
            <option value="date-desc">Newest first</option>
            <option value="date-asc">Oldest first</option>
            <option value="title">Title A–Z</option>
          </Select>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-text-muted">Loading achievements...</p>
      ) : items.length === 0 ? (
        <EmptyState icon={Award} title="No certificates yet" description="Record academic achievements and upload certificate images or PDFs." action={<Button variant="primary" onClick={() => setEditing({ title: "" })}>Add achievement</Button>} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="No matching achievements" description="Try a different search term or category." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((c) => {
            const atts = attachments[c.id] || [];
            return (
              <Card key={c.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Award size={15} className="shrink-0 text-primary" />
                        <p className="truncate font-medium text-text">{c.title}</p>
                      </div>
                      <p className="mt-0.5 text-sm text-text-muted">{c.issuingOrganization || "Organization not specified"}{c.dateReceived ? ` · ${c.dateReceived}` : ""}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {c.achievementCategory && <Badge tone="primary">{c.achievementCategory}</Badge>}
                        <Badge>{atts.length} file{atts.length === 1 ? "" : "s"}</Badge>
                      </div>
                      {c.description && <p className="mt-2 line-clamp-3 text-sm text-text-muted">{c.description}</p>}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button variant="ghost" size="icon" aria-label={`Edit ${c.title}`} onClick={() => setEditing(c)}><Pencil size={14} /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${c.title}`} onClick={() => setDeleting(c)}><Trash2 size={14} /></Button>
                    </div>
                  </div>

                  <div className="mt-3 border-t border-border pt-3">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-xs font-medium uppercase tracking-wider text-text-muted">Attachments</p>
                      <label className="inline-flex cursor-pointer items-center gap-1 text-xs text-primary hover:underline">
                        <Upload size={12} /> {uploadingId === c.id ? "Uploading..." : "Upload"}
                        <input
                          type="file"
                          className="hidden"
                          accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,image/png,image/jpeg,image/webp,image/gif,application/pdf"
                          disabled={uploadingId === c.id}
                          onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(c.id, f); e.currentTarget.value = ""; }}
                        />
                      </label>
                    </div>
                    <div className="space-y-1">
                      {atts.map((a) => (
                        <div key={a.id} className="flex items-center justify-between rounded-md bg-bg-subtle px-2 py-1.5 text-sm">
                          <div className="flex min-w-0 items-center gap-2">
                            {isPdf(a.mimeType, a.originalName) ? <FileText size={14} className="shrink-0 text-text-muted" /> : <Eye size={14} className="shrink-0 text-text-muted" />}
                            <span className="truncate">{a.originalName}</span>
                            {a.sizeBytes ? <span className="shrink-0 text-[11px] text-text-faint">{formatBytes(a.sizeBytes)}</span> : null}
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <Button variant="ghost" size="sm" onClick={() => void openAttachment(a)}>View</Button>
                            <Button variant="ghost" size="sm" className="text-danger" aria-label={`Remove ${a.originalName}`} onClick={async () => {
                              try { await db.deleteAttachment(a.id); await load(); }
                              catch (e) { setError(errorMessage(e)); }
                            }}><X size={13} /></Button>
                          </div>
                        </div>
                      ))}
                      {atts.length === 0 && <p className="text-xs text-text-faint">No files uploaded yet.</p>}
                    </div>
                  </div>
                  <p className="mt-2 border-t border-border pt-2 text-[11px] text-text-faint">Updated {formatDateTime(c.updatedAt)}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit achievement" : "Add achievement"}
        wide
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={saving || !editing?.title?.trim()}>{saving ? "Saving..." : "Save"}</Button></>}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Title</label>
            <Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} placeholder="e.g. National Science Olympiad — Gold" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Issuing organization</label>
            <Input value={editing?.issuingOrganization || ""} onChange={(e) => setEditing((s) => ({ ...s, issuingOrganization: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Date received</label>
            <Input type="date" value={editing?.dateReceived || ""} onChange={(e) => setEditing((s) => ({ ...s, dateReceived: e.target.value }))} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Category</label>
            <Input list="certificate-categories" value={editing?.achievementCategory || ""} onChange={(e) => setEditing((s) => ({ ...s, achievementCategory: e.target.value }))} placeholder="Academic, competition, leadership..." />
            <datalist id="certificate-categories">{CATEGORY_SUGGESTIONS.map((category) => <option key={category} value={category} />)}</datalist>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Description</label>
            <Textarea value={editing?.description || ""} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} placeholder="What this achievement represents and why it matters." />
          </div>
        </div>
      </Modal>

      <Modal
        open={!!viewer}
        onClose={() => setViewer(null)}
        title={viewer?.name || "Certificate viewer"}
        wide
        footer={
          <div className="flex gap-2">
            {viewer && isImage(viewer.mime, viewer.name) && (
              <>
                <Button variant="ghost" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>Zoom out</Button>
                <Button variant="ghost" onClick={() => setZoom((z) => Math.min(3, z + 0.25))}>Zoom in</Button>
              </>
            )}
            {viewer && <a href={viewer.src} download={viewer.name} className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3.5 text-sm font-medium text-text hover:bg-surface-hover"><Download size={14} /> Download</a>}
            <Button onClick={() => setViewer(null)}>Close</Button>
          </div>
        }
      >
        {viewer && (isImage(viewer.mime, viewer.name) ? (
          <div className="max-h-[70vh] overflow-auto rounded-md border border-border bg-bg-subtle p-2">
            <img src={viewer.src} alt={viewer.name} style={{ transform: `scale(${zoom})`, transformOrigin: "top left" }} className="max-w-none" />
          </div>
        ) : isPdf(viewer.mime, viewer.name) ? (
          <iframe src={viewer.src} title={viewer.name} className="h-[70vh] w-full rounded-md border border-border" />
        ) : (
          <p className="text-sm text-text-muted">Preview not available for this file type.</p>
        ))}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete achievement?"
        description={`Delete "${deleting?.title}"? This removes the achievement and its attachment records.`}
        confirmLabel="Delete"
        destructive
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try { await db.deleteCertificate(deleting.id); setDeleting(null); await load(); }
          catch (e) { setError(errorMessage(e)); }
        }}
      />
    </div>
  );
}
