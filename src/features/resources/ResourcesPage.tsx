import { useCallback, useEffect, useMemo, useState } from "react";
import { FolderOpen, Search, ExternalLink, LayoutGrid, List } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { SubjectDot } from "../../components/ui/SubjectAvatar";
import { db } from "../../lib/tauri/database";
import { useSubjectStore } from "../../stores/subjectStore";
import { cn } from "../../lib/utils";
import type { Resource } from "../../types/database";

type SortKey = "newest" | "oldest" | "title" | "subject";

export function ResourcesPage() {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const [items, setItems] = useState<Resource[]>([]);
  const [query, setQuery] = useState("");
  const [subjectId, setSubjectId] = useState("all");
  const [type, setType] = useState("all");
  const [tag, setTag] = useState("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [view, setView] = useState<"grid" | "list">(() => (localStorage.getItem("scholaros-resources-view") === "list" ? "list" : "grid"));
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setItems(await db.listAllResources()); } catch (e: any) { setError(e?.message || String(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const changeView = (next: "grid" | "list") => {
    setView(next);
    localStorage.setItem("scholaros-resources-view", next);
  };

  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const types = useMemo(() => Array.from(new Set(items.map((i) => i.resourceType))).sort(), [items]);
  const tags = useMemo(() => Array.from(new Set(items.flatMap((r) => r.tags))).sort((a, b) => a.localeCompare(b)), [items]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((r) => {
      if (subjectId !== "all" && r.subjectId !== subjectId) return false;
      if (type !== "all" && r.resourceType !== type) return false;
      if (tag !== "all" && !r.tags.includes(tag)) return false;
      if (q && !`${r.title} ${r.description ?? ""} ${r.url ?? ""} ${r.personalComments ?? ""} ${r.tags.join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return list.sort((a, b) => {
      switch (sort) {
        case "oldest": return a.createdAt.localeCompare(b.createdAt);
        case "title": return a.title.localeCompare(b.title);
        case "subject": return (subjectMap[a.subjectId]?.name ?? "").localeCompare(subjectMap[b.subjectId]?.name ?? "");
        default: return b.createdAt.localeCompare(a.createdAt);
      }
    });
  }, [items, subjectId, type, tag, query, sort, subjectMap]);

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Resources" description="Access learning resources across all subjects." />
      {error && <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <div className="relative flex-1 md:min-w-56"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><Input className="pl-9" placeholder="Search resources, tags..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search resources" /></div>
        <Select className="w-full md:w-36" value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by resource type"><option value="all">All types</option>{types.map((t) => <option key={t} value={t}>{t}</option>)}</Select>
        <Select className="w-full md:w-36" value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Filter by tag"><option value="all">All tags</option>{tags.map((t) => <option key={t} value={t}>{t}</option>)}</Select>
        <Select className="w-full md:w-44" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} aria-label="Filter by subject"><option value="all">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select className="w-full md:w-36" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort resources"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title A–Z</option><option value="subject">Subject</option></Select>
        <div className="inline-flex overflow-hidden rounded-md border border-border">
          <button type="button" onClick={() => changeView("grid")} aria-label="Grid view" aria-pressed={view === "grid"} className={cn("p-2", view === "grid" ? "bg-primary-soft text-primary" : "bg-surface text-text-muted hover:text-text")}><LayoutGrid size={15} /></button>
          <button type="button" onClick={() => changeView("list")} aria-label="List view" aria-pressed={view === "list"} className={cn("p-2", view === "list" ? "bg-primary-soft text-primary" : "bg-surface text-text-muted hover:text-text")}><List size={15} /></button>
        </div>
      </div>
      {filtered.length === 0 ? <Card><CardContent className="p-6"><EmptyState icon={FolderOpen} title="No resources found" description="Resources added in subject workspaces will appear here." /></CardContent></Card> : view === "grid" ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((r) => { const s = subjectMap[r.subjectId]; return (
            <div key={r.id} className="flex flex-col rounded-lg border border-border bg-surface p-4 hover:bg-surface-hover">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-medium text-text">{r.title}</p><p className="flex items-center gap-1.5 text-xs text-text-muted"><SubjectDot color={s?.color} />{s?.name || "Unknown subject"}</p></div><Badge tone="primary">{r.resourceType}</Badge></div>
              {r.description && <p className="mt-2 line-clamp-2 text-sm text-text-muted">{r.description}</p>}
              {r.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{r.tags.map((t) => <Badge key={t} className="text-[10px]">{t}</Badge>)}</div>}
              <div className="mt-auto flex items-center gap-3 pt-3 text-xs">
                <button className="text-primary hover:underline" onClick={() => navigate(`/subjects/${r.subjectId}?tab=resources`)}>Open subject</button>
                {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-text-muted hover:text-text"><ExternalLink size={12} /> Link</a>}
              </div>
            </div>
          ); })}
        </div>
      ) : (
        <Card><CardContent className="p-0">
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-text-muted"><th className="px-4 py-3 font-medium">Resource</th><th className="px-4 py-3 font-medium">Subject</th><th className="px-4 py-3 font-medium">Type</th><th className="px-4 py-3 font-medium">Tags</th><th className="px-4 py-3 font-medium">Link</th></tr></thead><tbody>
            {filtered.map((r) => { const s = subjectMap[r.subjectId]; return (
              <tr key={r.id} className="cursor-pointer border-b border-border/60 last:border-0 hover:bg-surface-hover" onClick={() => navigate(`/subjects/${r.subjectId}?tab=resources`)}>
                <td className="px-4 py-3 font-medium text-text">{r.title}</td>
                <td className="px-4 py-3 text-text-muted"><span className="inline-flex items-center gap-2"><SubjectDot color={s?.color} />{s?.name || "Unknown subject"}</span></td>
                <td className="px-4 py-3"><Badge tone="primary">{r.resourceType}</Badge></td>
                <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{r.tags.map((t) => <Badge key={t} className="text-[10px]">{t}</Badge>)}</div></td>
                <td className="px-4 py-3">{r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline" onClick={(e) => e.stopPropagation()}><ExternalLink size={12} /> Open</a> : <span className="text-text-faint">—</span>}</td>
              </tr>
            ); })}
          </tbody></table></div>
        </CardContent></Card>
      )}
    </div>
  );
}
