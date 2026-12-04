import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus, BookOpen, Clock, CalendarDays, CheckCircle2, AlertCircle, TrendingUp,
  FlaskConical, FileText, Award, ArrowRight,
} from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { EmptyState } from "../../components/ui/EmptyState";
import { useUIStore } from "../../stores/uiStore";
import { formatLongDate } from "../../lib/utils";
import { DEMO_ACTIVITY, DEMO_ASSIGNMENTS, DEMO_SUBJECTS, DEMO_TODAY_SCHEDULE } from "../../data/demo";

const statusTone = { not_started: "default", in_progress: "primary", completed: "success", overdue: "danger" } as const;
const statusLabel = { not_started: "Not started", in_progress: "In progress", completed: "Completed", overdue: "Overdue" } as const;

export function DashboardPage() {
  const displayName = useUIStore((s) => s.displayName);
  const navigate = useNavigate();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const today = useMemo(() => formatLongDate(new Date()), []);

  const stats = [
    { label: "Active subjects", value: DEMO_SUBJECTS.length, icon: BookOpen },
    { label: "Completed assignments", value: DEMO_ASSIGNMENTS.filter((a) => a.status === "completed").length, icon: CheckCircle2 },
    { label: "Upcoming assessments", value: DEMO_SUBJECTS.reduce((n, s) => n + s.upcomingAssessments, 0), icon: AlertCircle },
    { label: "Recorded test results", value: 12, icon: TrendingUp },
  ];

  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        eyebrow={today}
        title={`Good day, ${displayName}`}
        description="Here's an overview of your academic workspace. Demo data is shown below until database-backed records are implemented in later phases."
        actions={<Button variant="primary" onClick={() => setQuickAddOpen(true)}><Plus size={16} /> Quick add</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary"><stat.icon size={18} /></div>
              <div>
                <p className="text-2xl font-semibold text-text">{stat.value}</p>
                <p className="text-sm text-text-muted">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Subject overview</CardTitle>
              <p className="mt-0.5 text-sm text-text-muted">Your active subjects and recent academic activity.</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/subjects")}>View all <ArrowRight size={14} /></Button>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2">
              {DEMO_SUBJECTS.map((subject) => (
                <button
                  key={subject.id}
                  onClick={() => navigate(`/subjects/${subject.id}`)}
                  className="rounded-lg border border-border bg-bg-subtle/30 p-4 text-left transition-colors hover:bg-surface-hover"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-semibold" style={{ color: subject.color, backgroundColor: `color-mix(in srgb, ${subject.color} 14%, transparent)` }}>
                        {subject.name.slice(0, 1)}
                      </span>
                      <div>
                        <p className="font-medium text-text">{subject.name}</p>
                        <p className="text-xs text-text-muted">{subject.teacher}</p>
                      </div>
                    </div>
                    {subject.upcomingAssessments > 0 && <Badge tone="warning">{subject.upcomingAssessments} upcoming</Badge>}
                  </div>
                  <p className="mt-3 text-sm text-text-muted">{subject.recentActivity}</p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-bg-muted">
                    <div className="h-full rounded-full" style={{ width: `${subject.progress ?? 0}%`, backgroundColor: subject.color }} />
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Today's schedule</CardTitle>
            <p className="mt-0.5 text-sm text-text-muted">Classes and timetable entries for today.</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {DEMO_TODAY_SCHEDULE.length === 0 ? (
              <EmptyState icon={CalendarDays} title="No classes today" description="Your timetable entries for today will appear here." />
            ) : DEMO_TODAY_SCHEDULE.map((entry) => (
              <div key={entry.id} className="flex gap-3 rounded-md border border-border p-3">
                <div className="w-1 rounded-full" style={{ backgroundColor: entry.subjectColor }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-text">{entry.subjectName}</p>
                    <span className="text-xs text-text-muted">{entry.startTime}–{entry.endTime}</span>
                  </div>
                  <p className="text-sm text-text-muted">{entry.location}{entry.teacher ? ` · ${entry.teacher}` : ""}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming assignments</CardTitle>
              <p className="mt-0.5 text-sm text-text-muted">Track deadlines and assignment status.</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/assignments")}>View all <ArrowRight size={14} /></Button>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-text-muted">
                    <th className="pb-2 pr-3 font-medium">Assignment</th>
                    <th className="pb-2 pr-3 font-medium">Subject</th>
                    <th className="pb-2 pr-3 font-medium">Due</th>
                    <th className="pb-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {DEMO_ASSIGNMENTS.map((a) => (
                    <tr key={a.id} className="border-b border-border/60 last:border-0">
                      <td className="py-3 pr-3 font-medium text-text">{a.title}</td>
                      <td className="py-3 pr-3"><span className="inline-flex items-center gap-2 text-text-muted"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: a.subjectColor }} />{a.subjectName}</span></td>
                      <td className="py-3 pr-3 text-text-muted">{a.dueDate}</td>
                      <td className="py-3"><Badge tone={statusTone[a.status]}>{statusLabel[a.status]}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <p className="mt-0.5 text-sm text-text-muted">Recent academic updates from your workspace.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {DEMO_ACTIVITY.map((item) => (
              <div key={item.id} className="flex gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-bg-muted text-text-muted">
                  {item.type === "test" ? <FlaskConical size={14} /> : item.type === "resource" ? <FileText size={14} /> : item.type === "certificate" ? <Award size={14} /> : <Clock size={14} />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-text">{item.title}</p>
                  <p className="text-xs text-text-muted">{item.subjectName} · {item.timestamp}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Modal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick add"
        description="Create common academic records from one place."
        footer={<Button onClick={() => setQuickAddOpen(false)}>Close</Button>}
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {["Subject", "Note", "Assignment", "Test result", "Resource", "Goal"].map((item) => (
            <button key={item} className="rounded-md border border-border px-3 py-2 text-left text-sm text-text hover:bg-surface-hover" onClick={() => setQuickAddOpen(false)}>
              <span className="font-medium">{item}</span>
              <span className="block text-xs text-text-muted">Available in upcoming phases</span>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
