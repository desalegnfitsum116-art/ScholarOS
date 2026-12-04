import { useCallback, useEffect, useMemo, useState } from "react";
import { Briefcase, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { db } from "../../lib/tauri/database";
import { useSubjectStore } from "../../stores/subjectStore";
import type { Assignment } from "../../types/database";

const statusTone = { not_started: "default", in_progress: "primary", completed: "success" } as const;
const statusLabel = { not_started: "Not started", in_progress: "In progress", completed: "Completed" } as const;
const priorityTone = { low: "default", medium: "warning", high: "danger" } as const;

export function AssignmentsPage() {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const [items, setItems] = useState<Assignment[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [subjectId, setSubjectId] = useState<string>("all");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setItems(await db.listAllAssignments()); }
    catch (e: any) { setError(e?.message || String(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const filtered = useMemo(() => items.filter((a) => {
    if (status !== "all" && a.status !== status) return false;
    if (subjectId !== "all" && a.subjectId !== subjectId) return false;
    if (query && !`${a.title} ${a.description || ""}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  }), [items, status, subjectId, query]);

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Assignments" description="Track assignments across all subjects." />
      {error && <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}
      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><Input className="pl-9" placeholder="Search assignments..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <select className="h-9 rounded-md border border-border bg-surface px-3 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option><option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select>
        <select className="h-9 rounded-md border border-border bg-surface px-3 text-sm" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}><option value="all">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      </div>
      <Card><CardContent className="p-0">
        {filtered.length === 0 ? <div className="p-6"><EmptyState icon={Briefcase} title="No assignments found" description="Assignments you create in subject workspaces will appear here." /></div> : (
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-text-muted"><th className="px-4 py-3 font-medium">Assignment</th><th className="px-4 py-3 font-medium">Subject</th><th className="px-4 py-3 font-medium">Due</th><th className="px-4 py-3 font-medium">Priority</th><th className="px-4 py-3 font-medium">Status</th></tr></thead><tbody>
            {filtered.map((a) => { const s = subjectMap[a.subjectId]; return (
              <tr key={a.id} className="border-b border-border/60 last:border-0 hover:bg-surface-hover cursor-pointer" onClick={() => navigate(`/subjects/${a.subjectId}?tab=assignments`)}>
                <td className="px-4 py-3 font-medium text-text">{a.title}</td>
                <td className="px-4 py-3 text-text-muted"><span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: s?.color || "#64748b" }} />{s?.name || "Unknown subject"}</span></td>
                <td className="px-4 py-3 text-text-muted">{a.dueDate || "—"}</td>
                <td className="px-4 py-3"><Badge tone={priorityTone[a.priority as keyof typeof priorityTone] || "default"}>{a.priority}</Badge></td>
                <td className="px-4 py-3"><Badge tone={statusTone[a.status as keyof typeof statusTone] || "default"}>{statusLabel[a.status as keyof typeof statusLabel] || a.status}</Badge></td>
              </tr>
            ); })}
          </tbody></table></div>
        )}
      </CardContent></Card>
    </div>
  );
}
