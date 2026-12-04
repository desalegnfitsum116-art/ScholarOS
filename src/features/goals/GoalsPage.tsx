import { useCallback, useEffect, useMemo, useState } from "react";
import { Target, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { db } from "../../lib/tauri/database";
import { useSubjectStore } from "../../stores/subjectStore";
import type { AcademicGoal } from "../../types/database";

export function GoalsPage() {
  const subjects = useSubjectStore((s) => s.subjects);
  const navigate = useNavigate();
  const [items, setItems] = useState<AcademicGoal[]>([]);
  const [query, setQuery] = useState("");
  const [subjectId, setSubjectId] = useState("all");
  const [showCompleted, setShowCompleted] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setItems(await db.listAllAcademicGoals()); } catch (e: any) { setError(e?.message || String(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const filtered = useMemo(() => items.filter((g) => {
    if (!showCompleted && g.completed) return false;
    if (subjectId !== "all" && g.subjectId !== subjectId) return false;
    if (query && !`${g.title} ${g.description || ""}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  }), [items, showCompleted, subjectId, query]);

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Goals" description="Track academic goals across all subjects." />
      {error && <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}
      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><Input className="pl-9" placeholder="Search goals..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <select className="h-9 rounded-md border border-border bg-surface px-3 text-sm" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}><option value="all">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <label className="inline-flex items-center gap-2 text-sm text-text-muted"><input type="checkbox" checked={showCompleted} onChange={(e) => setShowCompleted(e.target.checked)} /> Show completed</label>
      </div>
      {filtered.length === 0 ? <Card><CardContent className="p-6"><EmptyState icon={Target} title="No goals found" description="Goals created in subject workspaces will appear here." /></CardContent></Card> : (
        <div className="space-y-2">
          {filtered.map((g) => { const s = subjectMap[g.subjectId]; return (
            <div key={g.id} className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface p-4 hover:bg-surface-hover cursor-pointer" onClick={() => navigate(`/subjects/${g.subjectId}?tab=goals`)}>
              <div className="min-w-0"><p className={`font-medium ${g.completed ? "text-text-muted line-through" : "text-text"}`}>{g.title}</p><p className="text-sm text-text-muted">{s?.name || "Unknown subject"}{g.targetDate ? ` · Target ${g.targetDate}` : ""}</p>{g.description && <p className="text-sm text-text-muted mt-1 line-clamp-1">{g.description}</p>}</div>
              <Badge tone={g.completed ? "success" : "default"}>{g.completed ? "Completed" : (g.progress != null ? `${Math.round(g.progress)}%` : "Active")}</Badge>
            </div>
          ); })}
        </div>
      )}
    </div>
  );
}
