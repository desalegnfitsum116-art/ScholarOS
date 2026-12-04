import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, BookOpen, Clock, CheckCircle2, AlertCircle, TrendingUp, FlaskConical, FileText, Award, ArrowRight } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { EmptyState } from "../../components/ui/EmptyState";
import { useUIStore } from "../../stores/uiStore";
import { useSubjectStore } from "../../stores/subjectStore";
import { formatLongDate } from "../../lib/utils";
import { db } from "../../lib/tauri/database";
import type { ActivityLog, Assignment, TestResult } from "../../types/database";
import { SubjectFormModal } from "../subjects/SubjectFormModal";

const statusTone = { not_started: "default", in_progress: "primary", completed: "success" } as const;
const statusLabel = { not_started: "Not started", in_progress: "In progress", completed: "Completed" } as const;

export function DashboardPage() {
  const displayName = useUIStore((s) => s.displayName);
  const subjects = useSubjectStore((s) => s.subjects);
  const createSubject = useSubjectStore((s) => s.createSubject);
  const navigate = useNavigate();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [tests, setTests] = useState<TestResult[]>([]);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const today = useMemo(() => formatLongDate(new Date()), []);

  const load = useCallback(async () => {
    try {
      const [a, t, act] = await Promise.all([db.listAllAssignments(), db.listAllTestResults(), db.listRecentActivity(8)]);
      setAssignments(a); setTests(t); setActivity(act);
    } catch { /* tolerate missing Tauri runtime in dev */ }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const upcomingAssignments = useMemo(() => assignments.filter((a) => a.status !== "completed").slice(0, 6), [assignments]);
  const upcomingAssessments = useMemo(() => {
    const now = new Date().toISOString().slice(0, 10);
    return tests.filter((t) => t.testDate && t.testDate >= now).length;
  }, [tests]);

  const stats = [
    { label: "Active subjects", value: subjects.length, icon: BookOpen },
    { label: "Completed assignments", value: assignments.filter((a) => a.status === "completed").length, icon: CheckCircle2 },
    { label: "Upcoming assessments", value: upcomingAssessments, icon: AlertCircle },
    { label: "Recorded test results", value: tests.length, icon: TrendingUp },
  ];

  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        eyebrow={today}
        title={`Good day, ${displayName}`}
        description="Your academic workspace overview. All data shown here is stored locally on this device."
        actions={<Button variant="primary" onClick={() => setQuickAddOpen(true)}><Plus size={16} /> Quick add</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary"><stat.icon size={18} /></div>
              <div><p className="text-2xl font-semibold text-text">{stat.value}</p><p className="text-sm text-text-muted">{stat.label}</p></div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div><CardTitle>Subject overview</CardTitle><p className="mt-0.5 text-sm text-text-muted">Your active subjects from the local database.</p></div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/subjects")}>View all <ArrowRight size={14} /></Button>
          </CardHeader>
          <CardContent>
            {subjects.length === 0 ? (
              <EmptyState icon={BookOpen} title="No subjects yet" description="Create your first subject to start building your academic workspace." action={<Button variant="primary" onClick={() => setSubjectModalOpen(true)}><Plus size={16} /> Add subject</Button>} />
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {subjects.map((subject) => (
                  <button key={subject.id} onClick={() => navigate(`/subjects/${subject.id}`)} className="rounded-lg border border-border bg-bg-subtle/30 p-4 text-left transition-colors hover:bg-surface-hover">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold" style={{ color: subject.color, backgroundColor: `color-mix(in srgb, ${subject.color} 14%, transparent)` }}>{subject.name.slice(0, 1)}</span>
                      <div className="min-w-0"><p className="font-medium text-text truncate">{subject.name}</p><p className="text-xs text-text-muted truncate">{subject.teacher || subject.academicLevel || "No teacher assigned"}</p></div>
                    </div>
                    <p className="mt-3 text-sm text-text-muted line-clamp-2">{subject.description || "Open the workspace to add notes, assignments, and academic records."}</p>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div><CardTitle>Upcoming assignments</CardTitle><p className="mt-0.5 text-sm text-text-muted">Incomplete assignments across your subjects.</p></div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/assignments")}>View all <ArrowRight size={14} /></Button>
          </CardHeader>
          <CardContent>
            {upcomingAssignments.length === 0 ? <p className="text-sm text-text-muted">No upcoming assignments.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-border text-left text-text-muted"><th className="pb-2 pr-3 font-medium">Assignment</th><th className="pb-2 pr-3 font-medium">Subject</th><th className="pb-2 pr-3 font-medium">Due</th><th className="pb-2 font-medium">Status</th></tr></thead>
                  <tbody>{upcomingAssignments.map((a) => { const s = subjectMap[a.subjectId]; return (<tr key={a.id} className="border-b border-border/60 last:border-0"><td className="py-3 pr-3 font-medium text-text">{a.title}</td><td className="py-3 pr-3"><span className="inline-flex items-center gap-2 text-text-muted"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: s?.color || "#64748b" }} />{s?.name || "Unknown"}</span></td><td className="py-3 pr-3 text-text-muted">{a.dueDate || "—"}</td><td className="py-3"><Badge tone={statusTone[a.status as keyof typeof statusTone] || "default"}>{statusLabel[a.status as keyof typeof statusLabel] || a.status}</Badge></td></tr>); })}</tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Recent activity</CardTitle><p className="mt-0.5 text-sm text-text-muted">Latest local activity across ScholarOS.</p></CardHeader>
          <CardContent className="space-y-4">
            {activity.length === 0 ? <p className="text-sm text-text-muted">No recent activity yet.</p> : activity.map((item) => { const s = item.subjectId ? subjectMap[item.subjectId] : null; return (
              <div key={item.id} className="flex gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-bg-muted text-text-muted">{item.entityType === "test_result" ? <FlaskConical size={14} /> : item.entityType === "resource" ? <FileText size={14} /> : item.entityType === "certificate" ? <Award size={14} /> : <Clock size={14} />}</div>
                <div className="min-w-0"><p className="text-sm font-medium text-text">{item.title}</p><p className="text-xs text-text-muted">{s?.name ? `${s.name} · ` : ""}{new Date(item.createdAt).toLocaleString()}</p></div>
              </div>
            ); })}
          </CardContent>
        </Card>
      </div>

      <Modal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} title="Quick add" description="Create common academic records from one place." footer={<Button onClick={() => setQuickAddOpen(false)}>Close</Button>}>
        <div className="grid gap-2 sm:grid-cols-2">
          {[{ label: "Subject", hint: "Create a new subject workspace", action: () => { setQuickAddOpen(false); setSubjectModalOpen(true); } }, { label: "Note", hint: "Open a subject workspace to add notes", action: () => { setQuickAddOpen(false); navigate("/subjects"); } }, { label: "Assignment", hint: "Open a subject workspace to add assignments", action: () => { setQuickAddOpen(false); navigate("/subjects"); } }, { label: "Test result", hint: "Open a subject workspace to add test results", action: () => { setQuickAddOpen(false); navigate("/subjects"); } }, { label: "Resource", hint: "Open a subject workspace to add resources", action: () => { setQuickAddOpen(false); navigate("/subjects"); } }, { label: "Goal", hint: "Open a subject workspace to add goals", action: () => { setQuickAddOpen(false); navigate("/subjects"); } }].map((item) => (
            <button key={item.label} className="rounded-md border border-border px-3 py-2 text-left text-sm text-text hover:bg-surface-hover" onClick={item.action}>
              <span className="font-medium">{item.label}</span>
              <span className="block text-xs text-text-muted">{item.hint}</span>
            </button>
          ))}
        </div>
      </Modal>
      <SubjectFormModal open={subjectModalOpen} onClose={() => setSubjectModalOpen(false)} onSubmit={async (input) => { await createSubject(input); }} />
    </div>
  );
}
