import { useCallback, useEffect, useMemo, useState } from "react";
import { Briefcase, Search, AlertTriangle } from "lucide-react";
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
import { dueLabel, dueState, PRIORITY_RANK, STATUS_RANK } from "../../lib/records";
import { cn } from "../../lib/utils";
import type { Assignment } from "../../types/database";

const statusTone = { not_started: "default", in_progress: "primary", completed: "success" } as const;
const statusLabel = { not_started: "Not started", in_progress: "In progress", completed: "Completed" } as const;
const priorityTone = { low: "default", medium: "warning", high: "danger" } as const;
type SortKey = "due" | "priority" | "status" | "subject";

export function AssignmentsPage() {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const [items, setItems] = useState<Assignment[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [priority, setPriority] = useState<string>("all");
  const [subjectId, setSubjectId] = useState<string>("all");
  const [sort, setSort] = useState<SortKey>("due");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setItems(await db.listAllAssignments()); }
    catch (e: any) { setError(e?.message || String(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((a) => {
      if (status !== "all" && a.status !== status) return false;
      if (priority !== "all" && a.priority !== priority) return false;
      if (subjectId !== "all" && a.subjectId !== subjectId) return false;
      if (q && !`${a.title} ${a.description ?? ""} ${a.notes ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return list.sort((a, b) => {
      switch (sort) {
        case "priority": return (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3) || (a.dueDate ?? "").localeCompare(b.dueDate ?? "");
        case "status": return (STATUS_RANK[a.status] ?? 3) - (STATUS_RANK[b.status] ?? 3) || (a.dueDate ?? "").localeCompare(b.dueDate ?? "");
        case "subject": return (subjectMap[a.subjectId]?.name ?? "").localeCompare(subjectMap[b.subjectId]?.name ?? "");
        default: return (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31");
      }
    });
  }, [items, query, status, priority, subjectId, sort, subjectMap]);

  const overdue = items.filter((a) => a.status !== "completed" && dueState(a.dueDate) === "overdue").length;

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Assignments" description="Track assignments across all subjects, sorted by what is due next." />
      {error && <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}
      {overdue > 0 && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">
          <AlertTriangle size={15} /> {overdue} assignment{overdue === 1 ? " is" : "s are"} overdue.
        </div>
      )}
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:flex-wrap">
        <div className="relative flex-1 md:min-w-56"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><Input className="pl-9" placeholder="Search assignments..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search assignments" /></div>
        <Select className="w-full md:w-36" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status"><option value="all">All statuses</option><option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Completed</option></Select>
        <Select className="w-full md:w-32" value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Filter by priority"><option value="all">All priorities</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select>
        <Select className="w-full md:w-44" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} aria-label="Filter by subject"><option value="all">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select className="w-full md:w-36" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort assignments"><option value="due">Due date</option><option value="priority">Priority</option><option value="status">Status</option><option value="subject">Subject</option></Select>
      </div>
      <Card><CardContent className="p-0">
        {filtered.length === 0 ? <div className="p-6"><EmptyState icon={Briefcase} title="No assignments found" description="Assignments you create in subject workspaces will appear here." /></div> : (
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-text-muted"><th className="px-4 py-3 font-medium">Assignment</th><th className="px-4 py-3 font-medium">Subject</th><th className="px-4 py-3 font-medium">Due</th><th className="px-4 py-3 font-medium">Priority</th><th className="px-4 py-3 font-medium">Status</th></tr></thead><tbody>
            {filtered.map((a) => {
              const s = subjectMap[a.subjectId];
              const due = dueState(a.dueDate);
              return (
                <tr key={a.id} className={cn("cursor-pointer border-b border-border/60 last:border-0 hover:bg-surface-hover", due === "overdue" && a.status !== "completed" && "bg-danger-soft/20")} onClick={() => navigate(`/subjects/${a.subjectId}?tab=assignments`)}>
                  <td className="px-4 py-3 font-medium text-text">
                    <span className="flex items-center gap-2">
                      {due === "overdue" && a.status !== "completed" && <AlertTriangle size={13} className="shrink-0 text-danger" />}
                      {a.title}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-text-muted"><span className="inline-flex items-center gap-2"><SubjectDot color={s?.color} />{s?.name || "Unknown subject"}</span></td>
                  <td className={cn("px-4 py-3", due === "overdue" && a.status !== "completed" ? "font-medium text-danger" : due === "today" || due === "soon" ? "text-warning" : "text-text-muted")}>{dueLabel(a.dueDate)}</td>
                  <td className="px-4 py-3"><Badge tone={priorityTone[a.priority] || "default"}>{a.priority}</Badge></td>
                  <td className="px-4 py-3"><Badge tone={statusTone[a.status] || "default"}>{statusLabel[a.status] || a.status}</Badge></td>
                </tr>
              );
            })}
          </tbody></table></div>
        )}
      </CardContent></Card>
    </div>
  );
}
