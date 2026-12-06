import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Eye, Search, TrendingUp } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { Textarea } from "../../../components/ui/Textarea";
import { Modal } from "../../../components/ui/Modal";
import { Badge } from "../../../components/ui/Badge";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import { formatDateTime } from "../../../lib/records";
import { cn } from "../../../lib/utils";
import type { TestResult } from "../../../types/database";

type SortKey = "date-desc" | "date-asc" | "pct-desc" | "pct-asc" | "name";

const TYPE_SUGGESTIONS = ["Test", "Quiz", "Exam", "Midterm", "Final", "Assignment", "Practical", "Project", "Presentation"];
const SCALE_SUGGESTIONS = ["Percentage", "Raw marks", "Letter grade", "GPA 4.0", "GPA 5.0", "Custom"];

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong. Please try again.";
}

/** Percentage from the record's own score and maximum — never an assumed scale. */
function effectivePct(item: TestResult): number | null {
  if (item.percentage != null) return item.percentage;
  if (item.score != null && item.maxScore != null && item.maxScore > 0) {
    return (item.score / item.maxScore) * 100;
  }
  return null;
}

function pctTone(pct: number | null): string {
  if (pct == null) return "text-text-muted";
  if (pct >= 80) return "text-success";
  if (pct >= 60) return "text-warning";
  return "text-danger";
}

export function TestResultsSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<TestResult[]>([]);
  const [editing, setEditing] = useState<Partial<TestResult> | null>(null);
  const [deleting, setDeleting] = useState<TestResult | null>(null);
  const [viewing, setViewing] = useState<TestResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("date-desc");

  const load = useCallback(async () => {
    try {
      setItems(await db.listTestResults(subjectId));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [subjectId]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!editing?.name?.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await db.saveTestResult({
        id: editing.id,
        subjectId,
        name: editing.name.trim(),
        testDate: editing.testDate || undefined,
        score: editing.score ?? undefined,
        maxScore: editing.maxScore ?? undefined,
        grade: editing.grade || undefined,
        assessmentType: editing.assessmentType || undefined,
        teacherComments: editing.teacherComments || undefined,
        personalReflection: editing.personalReflection || undefined,
        gradingScale: editing.gradingScale || undefined,
      });
      setEditing(null);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const types = useMemo(
    () => Array.from(new Set(items.map((item) => item.assessmentType?.trim() || "Uncategorised"))).sort(),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      const type = item.assessmentType?.trim() || "Uncategorised";
      if (typeFilter !== "all" && type !== typeFilter) return false;
      if (!q) return true;
      return `${item.name} ${item.assessmentType ?? ""} ${item.grade ?? ""} ${item.teacherComments ?? ""} ${item.personalReflection ?? ""}`
        .toLowerCase()
        .includes(q);
    });
    const byDate = (a: TestResult, b: TestResult) => {
      const ad = a.testDate ?? "";
      const bd = b.testDate ?? "";
      return ad === bd ? a.createdAt.localeCompare(b.createdAt) : ad.localeCompare(bd);
    };
    return list.sort((a, b) => {
      switch (sort) {
        case "date-asc": return byDate(a, b);
        case "date-desc": return byDate(b, a);
        case "pct-desc": return (effectivePct(b) ?? -1) - (effectivePct(a) ?? -1);
        case "pct-asc": return (effectivePct(a) ?? -1) - (effectivePct(b) ?? -1);
        case "name": return a.name.localeCompare(b.name);
        default: return 0;
      }
    });
  }, [items, query, typeFilter, sort]);

  const summary = useMemo(() => {
    const scored = items.map(effectivePct).filter((pct): pct is number => pct != null);
    const average = scored.length ? scored.reduce((sum, pct) => sum + pct, 0) / scored.length : null;
    const best = scored.length ? Math.max(...scored) : null;
    return { count: items.length, average, best, scored: scored.length };
  }, [items]);

  const trend = useMemo(
    () =>
      items
        .filter((item) => item.testDate && effectivePct(item) != null)
        .slice()
        .sort((a, b) => (a.testDate ?? "").localeCompare(b.testDate ?? ""))
        .slice(-12),
    [items],
  );

  const editingPct = editing
    ? editing.score != null && editing.maxScore != null && editing.maxScore > 0
      ? (editing.score / editing.maxScore) * 100
      : null
    : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Test Results</h2>
          <p className="text-sm text-text-muted">Results use each assessment&apos;s own maximum, so mixed grading scales stay accurate.</p>
        </div>
        <Button variant="primary" onClick={() => setEditing({ name: "", assessmentType: "Test", gradingScale: "Percentage" })}>
          <Plus size={16} /> Add test result
        </Button>
      </div>

      {error && <div className="mb-3 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}

      {items.length > 0 && (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-surface p-4">
            <p className="text-xs uppercase tracking-wider text-text-faint">Assessments</p>
            <p className="mt-1 text-2xl font-semibold text-text">{summary.count}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <p className="text-xs uppercase tracking-wider text-text-faint">Average</p>
            <p className={cn("mt-1 text-2xl font-semibold", pctTone(summary.average))}>
              {summary.average != null ? `${summary.average.toFixed(1)}%` : "—"}
            </p>
            <p className="text-xs text-text-faint">{summary.scored} scored result{summary.scored === 1 ? "" : "s"}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <p className="text-xs uppercase tracking-wider text-text-faint">Best result</p>
            <p className={cn("mt-1 text-2xl font-semibold", pctTone(summary.best))}>
              {summary.best != null ? `${summary.best.toFixed(1)}%` : "—"}
            </p>
          </div>
        </div>
      )}

      {trend.length >= 2 && (
        <div className="mb-5 rounded-lg border border-border bg-surface p-4">
          <div className="mb-3 flex items-center gap-2">
            <TrendingUp size={15} className="text-primary" />
            <h3 className="text-sm font-semibold text-text">Performance over time</h3>
            <span className="text-xs text-text-faint">(percentage per assessment)</span>
          </div>
          <div className="flex h-40 items-end gap-2 overflow-x-auto pb-1">
            {trend.map((item) => {
              const pct = effectivePct(item) ?? 0;
              return (
                <div key={item.id} className="flex min-w-10 flex-1 flex-col items-center justify-end gap-1" title={`${item.name}: ${pct.toFixed(1)}%`}>
                  <span className="text-[10px] text-text-muted">{Math.round(pct)}%</span>
                  <div className="flex h-28 w-full items-end">
                    <div
                      className={cn("w-full rounded-t-sm", pct >= 80 ? "bg-success" : pct >= 60 ? "bg-warning" : "bg-danger")}
                      style={{ height: `${Math.max(4, Math.min(100, pct))}%` }}
                    />
                  </div>
                  <span className="w-full truncate text-center text-[10px] text-text-faint">{item.testDate?.slice(5) || ""}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={Plus}
          title="No test results"
          description="Record assessments and track your performance over time. Each result keeps its own score, maximum, and grading scale."
          action={<Button variant="primary" onClick={() => setEditing({ name: "", assessmentType: "Test", gradingScale: "Percentage" })}><Plus size={16} /> Add test result</Button>}
        />
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 md:flex-row md:items-center">
            <div className="relative min-w-0 flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tests, grades, reflections..." className="pl-8" aria-label="Search test results" />
            </div>
            <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="md:w-44" aria-label="Filter by assessment type">
              <option value="all">All assessment types</option>
              {types.map((type) => <option key={type} value={type}>{type}</option>)}
            </Select>
            <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="md:w-48" aria-label="Sort test results">
              <option value="date-desc">Newest first</option>
              <option value="date-asc">Oldest first</option>
              <option value="pct-desc">Highest percentage</option>
              <option value="pct-asc">Lowest percentage</option>
              <option value="name">Name A–Z</option>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={Search} title="No matching results" description="Try a different search term or assessment type." />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-bg-subtle text-text-muted">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">Test</th>
                    <th className="px-4 py-3 text-left font-medium">Type</th>
                    <th className="px-4 py-3 text-left font-medium">Date</th>
                    <th className="px-4 py-3 text-left font-medium">Score</th>
                    <th className="px-4 py-3 text-left font-medium">%</th>
                    <th className="px-4 py-3 text-left font-medium">Grade</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => {
                    const pct = effectivePct(item);
                    return (
                      <tr key={item.id} className="border-t border-border">
                        <td className="px-4 py-3">
                          <button className="text-left font-medium text-text hover:text-primary" onClick={() => setViewing(item)}>{item.name}</button>
                          {item.personalReflection && <p className="mt-0.5 line-clamp-1 text-xs text-text-faint">Reflection added</p>}
                        </td>
                        <td className="px-4 py-3 text-text-muted">{item.assessmentType || "—"}</td>
                        <td className="px-4 py-3 text-text-muted">{item.testDate || "—"}</td>
                        <td className="px-4 py-3 text-text-muted">{item.score != null && item.maxScore != null ? `${item.score}/${item.maxScore}` : item.score ?? "—"}</td>
                        <td className={cn("px-4 py-3 font-medium", pctTone(pct))}>{pct != null ? `${pct.toFixed(1)}%` : "—"}</td>
                        <td className="px-4 py-3 text-text-muted">{item.grade || "—"}</td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-0.5">
                            <Button variant="ghost" size="icon" aria-label={`View ${item.name}`} onClick={() => setViewing(item)}><Eye size={14} /></Button>
                            <Button variant="ghost" size="icon" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}><Pencil size={14} /></Button>
                            <Button variant="ghost" size="icon" aria-label={`Delete ${item.name}`} onClick={() => setDeleting(item)}><Trash2 size={14} /></Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit test result" : "Add test result"}
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button variant="primary" onClick={() => void save()} disabled={saving || !editing?.name?.trim()}>{saving ? "Saving..." : "Save"}</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Test name</label>
            <Input value={editing?.name || ""} onChange={(e) => setEditing((s) => ({ ...s, name: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Date</label>
            <Input type="date" value={editing?.testDate || ""} onChange={(e) => setEditing((s) => ({ ...s, testDate: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Assessment type</label>
            <Input list="test-assessment-types" value={editing?.assessmentType || ""} onChange={(e) => setEditing((s) => ({ ...s, assessmentType: e.target.value }))} placeholder="Test, quiz, exam..." />
            <datalist id="test-assessment-types">{TYPE_SUGGESTIONS.map((type) => <option key={type} value={type} />)}</datalist>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Score</label>
            <Input type="number" step="any" value={editing?.score ?? ""} onChange={(e) => setEditing((s) => ({ ...s, score: e.target.value === "" ? undefined : Number(e.target.value) }))} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Maximum score</label>
            <Input type="number" step="any" value={editing?.maxScore ?? ""} onChange={(e) => setEditing((s) => ({ ...s, maxScore: e.target.value === "" ? undefined : Number(e.target.value) }))} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Grade</label>
            <Input value={editing?.grade || ""} onChange={(e) => setEditing((s) => ({ ...s, grade: e.target.value }))} placeholder="e.g. A, 7, Merit" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Grading scale</label>
            <Input list="test-grading-scales" value={editing?.gradingScale || ""} onChange={(e) => setEditing((s) => ({ ...s, gradingScale: e.target.value }))} placeholder="e.g. Percentage" />
            <datalist id="test-grading-scales">{SCALE_SUGGESTIONS.map((scale) => <option key={scale} value={scale} />)}</datalist>
          </div>
          <div className="sm:col-span-2 rounded-md bg-bg-subtle px-3 py-2 text-sm text-text-muted">
            Calculated percentage:{" "}
            <span className={cn("font-medium", pctTone(editingPct))}>{editingPct != null ? `${editingPct.toFixed(1)}%` : "—"}</span>
            <span className="ml-1 text-xs text-text-faint">(based on this assessment&apos;s own maximum)</span>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Teacher comments</label>
            <Textarea value={editing?.teacherComments || ""} onChange={(e) => setEditing((s) => ({ ...s, teacherComments: e.target.value }))} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Personal reflection</label>
            <Textarea value={editing?.personalReflection || ""} onChange={(e) => setEditing((s) => ({ ...s, personalReflection: e.target.value }))} placeholder="What went well? What will you improve next time?" />
          </div>
        </div>
      </Modal>

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing?.name || "Test result"} wide footer={<Button onClick={() => setViewing(null)}>Close</Button>}>
        {viewing && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {viewing.assessmentType && <Badge tone="primary">{viewing.assessmentType}</Badge>}
              {viewing.gradingScale && <Badge>{viewing.gradingScale}</Badge>}
              {viewing.testDate && <Badge>{viewing.testDate}</Badge>}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-md bg-bg-subtle p-3">
                <p className="text-xs text-text-faint">Score</p>
                <p className="font-medium text-text">{viewing.score != null && viewing.maxScore != null ? `${viewing.score} / ${viewing.maxScore}` : viewing.score ?? "—"}</p>
              </div>
              <div className="rounded-md bg-bg-subtle p-3">
                <p className="text-xs text-text-faint">Percentage</p>
                <p className={cn("font-medium", pctTone(effectivePct(viewing)))}>{effectivePct(viewing) != null ? `${effectivePct(viewing)!.toFixed(1)}%` : "—"}</p>
              </div>
              <div className="rounded-md bg-bg-subtle p-3">
                <p className="text-xs text-text-faint">Grade</p>
                <p className="font-medium text-text">{viewing.grade || "—"}</p>
              </div>
            </div>
            <div>
              <h4 className="mb-1 text-sm font-semibold text-text">Teacher comments</h4>
              <p className="whitespace-pre-wrap text-sm text-text-muted">{viewing.teacherComments || "No comments recorded."}</p>
            </div>
            <div>
              <h4 className="mb-1 text-sm font-semibold text-text">Personal reflection</h4>
              <p className="whitespace-pre-wrap text-sm text-text-muted">{viewing.personalReflection || "No reflection recorded yet."}</p>
            </div>
            <p className="text-xs text-text-faint">Last updated {formatDateTime(viewing.updatedAt)}</p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete test result?"
        description={`Delete "${deleting?.name}"? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await db.deleteTestResult(deleting.id);
            setDeleting(null);
            await load();
          } catch (e) {
            setError(errorMessage(e));
          }
        }}
      />
    </div>
  );
}
