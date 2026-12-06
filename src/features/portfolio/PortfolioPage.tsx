import { useCallback, useEffect, useMemo, useState } from "react";
import { GraduationCap, Award, Search, Eye, FileText, Download } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import { SubjectChip } from "../../components/ui/SubjectAvatar";
import { db } from "../../lib/tauri/database";
import { useSubjectStore } from "../../stores/subjectStore";
import type { Attachment, Certificate } from "../../types/database";

type SortKey = "date-desc" | "date-asc" | "title" | "subject";

function isImage(mime?: string | null, name?: string) { return (mime || "").startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(name || ""); }
function isPdf(mime?: string | null, name?: string) { return mime === "application/pdf" || /\.pdf$/i.test(name || ""); }

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong. Please try again.";
}

export function PortfolioPage() {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const [items, setItems] = useState<Certificate[]>([]);
  const [attachments, setAttachments] = useState<Record<string, Attachment[]>>({});
  const [query, setQuery] = useState("");
  const [subjectId, setSubjectId] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<SortKey>("date-desc");
  const [viewer, setViewer] = useState<{ src: string; mime: string; name: string } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const certs = await db.listAllCertificates();
      setItems(certs);
      const entries = await Promise.all(certs.map(async (c) => [c.id, await db.listAttachments("certificate", c.id)] as const));
      setAttachments(Object.fromEntries(entries));
    } catch (e: any) { setError(e?.message || String(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const categories = useMemo(() => Array.from(new Set(items.map((c) => c.achievementCategory?.trim()).filter((c): c is string => !!c))).sort((a, b) => a.localeCompare(b)), [items]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((c) => {
      if (subjectId !== "all" && c.subjectId !== subjectId) return false;
      if (category !== "all" && (c.achievementCategory?.trim() || "") !== category) return false;
      if (q && !`${c.title} ${c.issuingOrganization ?? ""} ${c.description ?? ""} ${c.achievementCategory ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return list.sort((a, b) => {
      switch (sort) {
        case "date-asc": return (a.dateReceived ?? "").localeCompare(b.dateReceived ?? "");
        case "title": return a.title.localeCompare(b.title);
        case "subject": return (subjectMap[a.subjectId ?? ""]?.name ?? "").localeCompare(subjectMap[b.subjectId ?? ""]?.name ?? "");
        default: return (b.dateReceived ?? "").localeCompare(a.dateReceived ?? "");
      }
    });
  }, [items, subjectId, category, query, sort, subjectMap]);

  const openAttachment = async (a: Attachment) => {
    try {
      const data = await db.readAttachmentData(a.id);
      setZoom(1);
      setViewer({ src: `data:${data.mimeType};base64,${data.dataBase64}`, mime: data.mimeType, name: data.originalName });
    } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Academic Portfolio" description="Certificates and achievements across your subjects, including uploaded images and PDFs." />
      {error && <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <div className="relative flex-1 md:min-w-56"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><Input className="pl-9" placeholder="Search achievements..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search achievements" /></div>
        <Select className="w-full md:w-40" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category"><option value="all">All categories</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
        <Select className="w-full md:w-44" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} aria-label="Filter by subject"><option value="all">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select className="w-full md:w-36" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort achievements"><option value="date-desc">Newest first</option><option value="date-asc">Oldest first</option><option value="title">Title A–Z</option><option value="subject">Subject</option></Select>
      </div>
      {filtered.length === 0 ? <Card><CardContent className="p-6"><EmptyState icon={GraduationCap} title="No portfolio items found" description="Certificates and achievements added in subject workspaces will appear here." /></CardContent></Card> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => { const s = c.subjectId ? subjectMap[c.subjectId] : null; const atts = attachments[c.id] || []; return (
            <Card key={c.id}>
              <CardContent className="flex h-full flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-text">{c.title}</p>
                    <p className="text-sm text-text-muted">{c.issuingOrganization || "Issuing organization not specified"}</p>
                  </div>
                  <Award size={16} className="shrink-0 text-primary" />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                  {c.dateReceived && <span>{c.dateReceived}</span>}
                  {s && <SubjectChip color={s.color}>{s.name}</SubjectChip>}
                  {c.achievementCategory && <Badge tone="primary">{c.achievementCategory}</Badge>}
                </div>
                {c.description && <p className="mt-2 line-clamp-3 text-sm text-text-muted">{c.description}</p>}
                {atts.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {atts.map((a) => (
                      <div key={a.id} className="flex items-center justify-between rounded-md bg-bg-subtle px-2 py-1.5 text-xs">
                        <span className="flex min-w-0 items-center gap-1"><span className="shrink-0">{isPdf(a.mimeType, a.originalName) ? <FileText size={12} /> : <Eye size={12} />}</span><span className="truncate">{a.originalName}</span></span>
                        <button className="ml-2 shrink-0 text-primary hover:underline" onClick={() => void openAttachment(a)}>View</button>
                      </div>
                    ))}
                  </div>
                )}
                {c.subjectId && <button className="mt-auto pt-3 text-left text-xs text-primary hover:underline" onClick={() => navigate(`/subjects/${c.subjectId}?tab=certificates`)}>Open subject</button>}
              </CardContent>
            </Card>
          ); })}
        </div>
      )}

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
          <div className="max-h-[70vh] overflow-auto rounded-md border border-border bg-bg-subtle p-2"><img src={viewer.src} alt={viewer.name} style={{ transform: `scale(${zoom})`, transformOrigin: "top left" }} className="max-w-none" /></div>
        ) : isPdf(viewer.mime, viewer.name) ? (
          <iframe src={viewer.src} title={viewer.name} className="h-[70vh] w-full rounded-md border border-border" />
        ) : <p className="text-sm text-text-muted">Preview not available for this file type. Use the download button to open it.</p>)}
      </Modal>
    </div>
  );
}
