import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import type { TestResult } from "../../../types/database";

export function TestResultsSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<TestResult[]>([]);
  const [editing, setEditing] = useState<Partial<TestResult> | null>(null);
  const [deleting, setDeleting] = useState<TestResult | null>(null);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => { setItems(await db.listTestResults(subjectId)); }, [subjectId]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!editing?.name?.trim()) return;
    setSaving(true);
    try {
      await db.saveTestResult({ id: editing.id, subjectId, name: editing.name.trim(), testDate: editing.testDate || undefined, score: editing.score ?? undefined, maxScore: editing.maxScore ?? undefined, grade: editing.grade || undefined, assessmentType: editing.assessmentType || undefined, teacherComments: editing.teacherComments || undefined, personalReflection: editing.personalReflection || undefined });
      setEditing(null); await load();
    } finally { setSaving(false); }
  };

  const pct = (s?: number | null, m?: number | null) => (s != null && m != null && m > 0 ? `${((s / m) * 100).toFixed(1)}%` : "—");

  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Test Results</h2><Button variant="primary" onClick={() => setEditing({ name: "" })}><Plus size={16} /> Add test result</Button></div>
      {items.length === 0 ? <EmptyState icon={Plus} title="No test results" description="Record assessments and track your performance over time." /> : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm"><thead className="bg-bg-subtle text-text-muted"><tr><th className="px-4 py-3 text-left font-medium">Test</th><th className="px-4 py-3 text-left font-medium">Date</th><th className="px-4 py-3 text-left font-medium">Score</th><th className="px-4 py-3 text-left font-medium">%</th><th className="px-4 py-3 text-left font-medium">Grade</th><th className="px-4 py-3"></th></tr></thead>
            <tbody>{items.map((t) => (<tr key={t.id} className="border-t border-border"><td className="px-4 py-3 font-medium">{t.name}</td><td className="px-4 py-3 text-text-muted">{t.testDate || "—"}</td><td className="px-4 py-3 text-text-muted">{t.score != null && t.maxScore != null ? `${t.score}/${t.maxScore}` : "—"}</td><td className="px-4 py-3 text-text-muted">{t.percentage != null ? `${t.percentage.toFixed(1)}%` : pct(t.score, t.maxScore)}</td><td className="px-4 py-3 text-text-muted">{t.grade || "—"}</td><td className="px-4 py-3 text-right"><Button variant="ghost" size="icon" onClick={() => setEditing(t)}><Pencil size={14} /></Button><Button variant="ghost" size="icon" onClick={() => setDeleting(t)}><Trash2 size={14} /></Button></td></tr>))}</tbody>
          </table>
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit test result" : "Add test result"} wide footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()} disabled={saving || !editing?.name?.trim()}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Test name</label><Input value={editing?.name || ""} onChange={(e) => setEditing((s) => ({ ...s, name: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Date</label><Input type="date" value={editing?.testDate || ""} onChange={(e) => setEditing((s) => ({ ...s, testDate: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Assessment type</label><Input value={editing?.assessmentType || ""} onChange={(e) => setEditing((s) => ({ ...s, assessmentType: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Score</label><Input type="number" value={editing?.score ?? ""} onChange={(e) => setEditing((s) => ({ ...s, score: e.target.value === "" ? undefined : Number(e.target.value) }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Max score</label><Input type="number" value={editing?.maxScore ?? ""} onChange={(e) => setEditing((s) => ({ ...s, maxScore: e.target.value === "" ? undefined : Number(e.target.value) }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Grade</label><Input value={editing?.grade || ""} onChange={(e) => setEditing((s) => ({ ...s, grade: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Teacher comments</label><Input value={editing?.teacherComments || ""} onChange={(e) => setEditing((s) => ({ ...s, teacherComments: e.target.value }))} /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Personal reflection</label><textarea className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" value={editing?.personalReflection || ""} onChange={(e) => setEditing((s) => ({ ...s, personalReflection: e.target.value }))} /></div>
        </div>
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete test result?" description={`Delete "${deleting?.name}"?`} confirmLabel="Delete" destructive onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) { await db.deleteTestResult(deleting.id); setDeleting(null); await load(); } }} />
    </div>
  );
}
