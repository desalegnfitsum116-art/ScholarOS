import { useCallback, useEffect, useMemo, useState } from "react";
import { GraduationCap, Award, Search, Eye, FileText } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import { db } from "../../lib/tauri/database";
import { useSubjectStore } from "../../stores/subjectStore";
import type { Attachment, Certificate } from "../../types/database";

function isImage(mime?: string | null, name?: string) { return (mime || "").startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(name || ""); }
function isPdf(mime?: string | null, name?: string) { return mime === "application/pdf" || /\.pdf$/i.test(name || ""); }

export function PortfolioPage() {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const [items, setItems] = useState<Certificate[]>([]);
  const [attachments, setAttachments] = useState<Record<string, Attachment[]>>({});
  const [query, setQuery] = useState("");
  const [subjectId, setSubjectId] = useState("all");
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
  const filtered = useMemo(() => items.filter((c) => {
    if (subjectId !== "all" && c.subjectId !== subjectId) return false;
    if (query && !`${c.title} ${c.issuingOrganization || ""} ${c.description || ""} ${c.achievementCategory || ""}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  }), [items, subjectId, query]);

  const openAttachment = async (a: Attachment) => {
    const data = await db.readAttachmentData(a.id);
    setZoom(1);
    setViewer({ src: `data:${data.mimeType};base64,${data.dataBase64}`, mime: data.mimeType, name: data.originalName });
  };

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Academic Portfolio" description="Certificates and achievements across your subjects, including uploaded images and PDFs." />
      {error && <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}
      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><Input className="pl-9" placeholder="Search achievements..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <select className="h-9 rounded-md border border-border bg-surface px-3 text-sm" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}><option value="all">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      </div>
      {filtered.length === 0 ? <Card><CardContent className="p-6"><EmptyState icon={GraduationCap} title="No portfolio items found" description="Certificates and achievements added in subject workspaces will appear here." /></CardContent></Card> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => { const s = c.subjectId ? subjectMap[c.subjectId] : null; const atts = attachments[c.id] || []; return (
            <div key={c.id} className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="font-medium text-text">{c.title}</p><p className="text-sm text-text-muted">{c.issuingOrganization || "Issuing organization not specified"}</p></div><Award size={16} className="text-primary shrink-0" /></div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-text-muted">{c.dateReceived && <span>{c.dateReceived}</span>}{s && <Badge>{s.name}</Badge>}{c.achievementCategory && <Badge>{c.achievementCategory}</Badge>}</div>
              {c.description && <p className="mt-2 text-sm text-text-muted line-clamp-3">{c.description}</p>}
              {atts.length > 0 && <div className="mt-3 space-y-1">{atts.map((a) => <div key={a.id} className="flex items-center justify-between rounded-md bg-bg-subtle px-2 py-1.5 text-xs"><span className="truncate flex items-center gap-1">{isPdf(a.mimeType,a.originalName)?<FileText size={12}/>:<Eye size={12}/>}{a.originalName}</span><button className="text-primary hover:underline ml-2 shrink-0" onClick={() => void openAttachment(a)}>View</button></div>)}</div>}
              {c.subjectId && <button className="mt-3 text-xs text-primary hover:underline" onClick={() => navigate(`/subjects/${c.subjectId}?tab=certificates`)}>Open subject</button>}
            </div>
          ); })}
        </div>
      )}

      <Modal open={!!viewer} onClose={() => setViewer(null)} title={viewer?.name || "Certificate viewer"} wide footer={<div className="flex gap-2">{isImage(viewer?.mime, viewer?.name) && <><Button variant="ghost" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>Zoom out</Button><Button variant="ghost" onClick={() => setZoom((z) => Math.min(3, z + 0.25))}>Zoom in</Button></>}<Button onClick={() => setViewer(null)}>Close</Button></div>}>
        {viewer && (isImage(viewer.mime, viewer.name) ? (
          <div className="overflow-auto max-h-[70vh] rounded-md border border-border bg-bg-subtle p-2"><img src={viewer.src} alt={viewer.name} style={{ transform: `scale(${zoom})`, transformOrigin: "top left" }} className="max-w-none" /></div>
        ) : isPdf(viewer.mime, viewer.name) ? (
          <iframe src={viewer.src} title={viewer.name} className="w-full h-[70vh] rounded-md border border-border" />
        ) : <p className="text-sm text-text-muted">Preview not available for this file type.</p>)}
      </Modal>
    </div>
  );
}
