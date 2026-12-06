import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus, Pencil, Trash2, ExternalLink, Search, LayoutGrid, List, Upload,
  Paperclip, Eye, FileText, Download,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card, CardContent } from "../../../components/ui/Card";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { Textarea } from "../../../components/ui/Textarea";
import { Modal } from "../../../components/ui/Modal";
import { Badge } from "../../../components/ui/Badge";
import { EmptyState } from "../../../components/ui/EmptyState";
import { TagInput } from "../../../components/ui/TagInput";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import { formatDateTime } from "../../../lib/records";
import { cn } from "../../../lib/utils";
import type { Attachment, Resource } from "../../../types/database";

const RESOURCE_TYPES = ["link", "pdf", "image", "document", "presentation", "video", "note", "other"] as const;
const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
type SortKey = "newest" | "oldest" | "title" | "type";

function isImage(mime?: string | null, name?: string) { return (mime || "").startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(name || ""); }
function isPdf(mime?: string | null, name?: string) { return mime === "application/pdf" || /\.pdf$/i.test(name || ""); }

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong. Please try again.";
}

export function ResourcesSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<Resource[]>([]);
  const [attachments, setAttachments] = useState<Record<string, Attachment[]>>({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Resource> | null>(null);
  const [deleting, setDeleting] = useState<Resource | null>(null);
  const [viewer, setViewer] = useState<{ src: string; mime: string; name: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [view, setView] = useState<"grid" | "list">("grid");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const resources = await db.listResources(subjectId);
      setItems(resources);
      const entries = await Promise.all(
        resources.map(async (resource) => [resource.id, await db.listAttachments("resource", resource.id)] as const),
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
      await db.saveResource({
        id: editing.id,
        subjectId,
        title: editing.title.trim(),
        description: editing.description || undefined,
        resourceType: editing.resourceType || "link",
        url: editing.url || undefined,
        personalComments: editing.personalComments || undefined,
        tags: editing.tags ?? [],
      });
      setEditing(null);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const upload = async (resourceId: string, file: File) => {
    setError(null);
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setError("That file is larger than 20 MB. Please upload a smaller file.");
      return;
    }
    setUploadingId(resourceId);
    try {
      const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
      await db.importAttachment("resource", resourceId, file.name, file.type || undefined, bytes);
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
      setViewer({ src: `data:${data.mimeType};base64,${data.dataBase64}`, mime: data.mimeType, name: data.originalName });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const allTags = useMemo(
    () => Array.from(new Set(items.flatMap((item) => item.tags))).sort((a, b) => a.localeCompare(b)),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (typeFilter !== "all" && item.resourceType !== typeFilter) return false;
      if (tagFilter !== "all" && !item.tags.includes(tagFilter)) return false;
      if (!q) return true;
      return `${item.title} ${item.description ?? ""} ${item.url ?? ""} ${item.personalComments ?? ""} ${item.tags.join(" ")}`
        .toLowerCase()
        .includes(q);
    });
    return list.sort((a, b) => {
      switch (sort) {
        case "oldest": return a.createdAt.localeCompare(b.createdAt);
        case "title": return a.title.localeCompare(b.title);
        case "type": return a.resourceType.localeCompare(b.resourceType) || a.title.localeCompare(b.title);
        default: return b.createdAt.localeCompare(a.createdAt);
      }
    });
  }, [items, query, typeFilter, tagFilter, sort]);

  const header = (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-lg font-semibold">Resources</h2>
        <p className="text-sm text-text-muted">Save links, documents, and study material. Add tags and attachments to keep everything findable.</p>
      </div>
      <div className="flex items-center gap-2">
        <div className="inline-flex overflow-hidden rounded-md border border-border">
          <button type="button" onClick={() => setView("grid")} aria-label="Grid view" aria-pressed={view === "grid"} className={cn("p-2", view === "grid" ? "bg-primary-soft text-primary" : "bg-surface text-text-muted hover:text-text")}><LayoutGrid size={15} /></button>
          <button type="button" onClick={() => setView("list")} aria-label="List view" aria-pressed={view === "list"} className={cn("p-2", view === "list" ? "bg-primary-soft text-primary" : "bg-surface text-text-muted hover:text-text")}><List size={15} /></button>
        </div>
        <Button variant="primary" onClick={() => setEditing({ title: "", resourceType: "link", tags: [] })}><Plus size={16} /> Add resource</Button>
      </div>
    </div>
  );

  const renderAttachments = (r: Resource, compact = false) => {
    const atts = attachments[r.id] || [];
    return (
      <div className={cn("border-t border-border pt-2", compact ? "mt-2" : "mt-3")}>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-text-muted"><Paperclip size={11} /> {atts.length} file{atts.length === 1 ? "" : "s"}</span>
          <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-primary hover:underline">
            <Upload size={11} /> {uploadingId === r.id ? "Uploading..." : "Attach"}
            <input type="file" className="hidden" disabled={uploadingId === r.id} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(r.id, f); e.currentTarget.value = ""; }} />
          </label>
        </div>
        {atts.length > 0 && (
          <div className="space-y-1">
            {atts.slice(0, compact ? 2 : atts.length).map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded bg-bg-subtle px-2 py-1 text-xs">
                <span className="flex min-w-0 items-center gap-1.5">
                  {isPdf(a.mimeType, a.originalName) ? <FileText size={12} className="shrink-0" /> : <Eye size={12} className="shrink-0" />}
                  <span className="truncate">{a.originalName}</span>
                </span>
                <span className="flex shrink-0 gap-1">
                  <button className="text-primary hover:underline" onClick={() => void openAttachment(a)}>View</button>
                  <button className="text-danger hover:underline" onClick={async () => { try { await db.deleteAttachment(a.id); await load(); } catch (e) { setError(errorMessage(e)); } }}>Remove</button>
                </span>
              </div>
            ))}
            {compact && atts.length > 2 && <p className="text-[11px] text-text-faint">+{atts.length - 2} more</p>}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      {header}
      {error && <div className="mb-3 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}

      {items.length > 0 && (
        <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search resources, links, tags..." className="pl-8" aria-label="Search resources" />
          </div>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="md:w-36" aria-label="Filter by type">
            <option value="all">All types</option>
            {RESOURCE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </Select>
          <Select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className="md:w-36" aria-label="Filter by tag">
            <option value="all">All tags</option>
            {allTags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="md:w-40" aria-label="Sort resources">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title A–Z</option>
            <option value="type">Type</option>
          </Select>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-text-muted">Loading resources...</p>
      ) : items.length === 0 ? (
        <EmptyState icon={Plus} title="No resources" description="Save links, references, and study materials for this subject." action={<Button variant="primary" onClick={() => setEditing({ title: "", resourceType: "link", tags: [] })}>Add resource</Button>} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="No matching resources" description="Try a different search term, type, or tag." />
      ) : view === "grid" ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex h-full flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 truncate font-medium text-text">{r.title}</p>
                  <Badge tone="primary">{r.resourceType}</Badge>
                </div>
                {r.description && <p className="mt-1.5 line-clamp-3 text-sm text-text-muted">{r.description}</p>}
                {r.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{r.tags.map((tag) => <Badge key={tag} className="text-[10px]">{tag}</Badge>)}</div>}
                {r.url && (
                  <a href={r.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 truncate text-xs text-primary hover:underline">
                    <ExternalLink size={12} /> <span className="truncate">{r.url}</span>
                  </a>
                )}
                {renderAttachments(r, true)}
                <div className="mt-auto flex justify-end gap-1 pt-2">
                  <Button variant="ghost" size="icon" aria-label={`Edit ${r.title}`} onClick={() => setEditing(r)}><Pencil size={14} /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${r.title}`} onClick={() => setDeleting(r)}><Trash2 size={14} /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => (
            <Card key={r.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-text">{r.title}</p>
                      <Badge tone="primary">{r.resourceType}</Badge>
                      {r.tags.map((tag) => <Badge key={tag} className="text-[10px]">{tag}</Badge>)}
                    </div>
                    {r.description && <p className="mt-1 text-sm text-text-muted">{r.description}</p>}
                    {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"><ExternalLink size={12} /> {r.url}</a>}
                    {renderAttachments(r)}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="icon" aria-label={`Edit ${r.title}`} onClick={() => setEditing(r)}><Pencil size={14} /></Button>
                    <Button variant="ghost" size="icon" aria-label={`Delete ${r.title}`} onClick={() => setDeleting(r)}><Trash2 size={14} /></Button>
                  </div>
                </div>
                <p className="mt-2 border-t border-border pt-2 text-[11px] text-text-faint">Updated {formatDateTime(r.updatedAt)}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit resource" : "Add resource"}
        wide
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={saving || !editing?.title?.trim()}>{saving ? "Saving..." : "Save"}</Button></>}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Title</label>
            <Input value={editing?.title || ""} onChange={(e) => setEditing((s) => ({ ...s, title: e.target.value }))} placeholder="e.g. Khan Academy — Cell division" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Type</label>
            <Select value={editing?.resourceType || "link"} onChange={(e) => setEditing((s) => ({ ...s, resourceType: e.target.value }))}>
              {RESOURCE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">URL / reference</label>
            <Input value={editing?.url || ""} onChange={(e) => setEditing((s) => ({ ...s, url: e.target.value }))} placeholder="https://..." />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Tags</label>
            <TagInput value={editing?.tags ?? []} onChange={(tags) => setEditing((s) => ({ ...s, tags }))} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Description</label>
            <Textarea value={editing?.description || ""} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Personal comments</label>
            <Textarea value={editing?.personalComments || ""} onChange={(e) => setEditing((s) => ({ ...s, personalComments: e.target.value }))} placeholder="Why this is useful, what to focus on..." />
          </div>
        </div>
      </Modal>

      <Modal
        open={!!viewer}
        onClose={() => setViewer(null)}
        title={viewer?.name || "Attachment preview"}
        wide
        footer={<div className="flex gap-2">{viewer && <a href={viewer.src} download={viewer.name} className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3.5 text-sm font-medium text-text hover:bg-surface-hover"><Download size={14} /> Download</a>}<Button onClick={() => setViewer(null)}>Close</Button></div>}
      >
        {viewer && (isImage(viewer.mime, viewer.name) ? (
          <div className="max-h-[70vh] overflow-auto rounded-md border border-border bg-bg-subtle p-2"><img src={viewer.src} alt={viewer.name} className="max-w-full" /></div>
        ) : isPdf(viewer.mime, viewer.name) ? (
          <iframe src={viewer.src} title={viewer.name} className="h-[70vh] w-full rounded-md border border-border" />
        ) : (
          <p className="text-sm text-text-muted">Preview not available for this file type. Use the download button to open it.</p>
        ))}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete resource?"
        description={`Delete "${deleting?.title}"? Its attachment records will also be removed.`}
        confirmLabel="Delete"
        destructive
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try { await db.deleteResource(deleting.id); setDeleting(null); await load(); }
          catch (e) { setError(errorMessage(e)); }
        }}
      />
    </div>
  );
}
