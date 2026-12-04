import { useCallback, useEffect, useMemo, useState } from "react";
import { FolderOpen, Search, ExternalLink } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { db } from "../../lib/tauri/database";
import { useSubjectStore } from "../../stores/subjectStore";
import type { Resource } from "../../types/database";

export function ResourcesPage() {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const [items, setItems] = useState<Resource[]>([]);
  const [query, setQuery] = useState("");
  const [subjectId, setSubjectId] = useState("all");
  const [type, setType] = useState("all");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setItems(await db.listAllResources()); } catch (e: any) { setError(e?.message || String(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const types = useMemo(() => Array.from(new Set(items.map((i) => i.resourceType))).sort(), [items]);
  const filtered = useMemo(() => items.filter((r) => {
    if (subjectId !== "all" && r.subjectId !== subjectId) return false;
    if (type !== "all" && r.resourceType !== type) return false;
    if (query && !`${r.title} ${r.description || ""} ${r.url || ""}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  }), [items, subjectId, type, query]);

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Resources" description="Access learning resources across all subjects." />
      {error && <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}
      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><Input className="pl-9" placeholder="Search resources..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <select className="h-9 rounded-md border border-border bg-surface px-3 text-sm" value={type} onChange={(e) => setType(e.target.value)}><option value="all">All types</option>{types.map((t) => <option key={t} value={t}>{t}</option>)}</select>
        <select className="h-9 rounded-md border border-border bg-surface px-3 text-sm" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}><option value="all">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      </div>
      {filtered.length === 0 ? <Card><CardContent className="p-6"><EmptyState icon={FolderOpen} title="No resources found" description="Resources added in subject workspaces will appear here." /></CardContent></Card> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((r) => { const s = subjectMap[r.subjectId]; return (
            <div key={r.id} className="rounded-lg border border-border bg-surface p-4 hover:bg-surface-hover">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="font-medium text-text truncate">{r.title}</p><p className="text-xs text-text-muted">{s?.name || "Unknown subject"}</p></div><Badge>{r.resourceType}</Badge></div>
              {r.description && <p className="mt-2 text-sm text-text-muted line-clamp-2">{r.description}</p>}
              <div className="mt-3 flex items-center gap-2 text-xs">
                <button className="text-primary hover:underline" onClick={() => navigate(`/subjects/${r.subjectId}?tab=resources`)}>Open subject</button>
                {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-text-muted hover:text-text"><ExternalLink size={12} /> Link</a>}
              </div>
            </div>
          ); })}
        </div>
      )}
    </div>
  );
}
