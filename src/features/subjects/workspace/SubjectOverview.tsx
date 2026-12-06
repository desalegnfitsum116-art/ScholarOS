import { useEffect, useState } from "react";
import { BookOpen, FlaskConical, Briefcase, FolderOpen, Target } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/Card";
import { db } from "../../../lib/tauri/database";
import { subjectColorVar } from "../../../lib/subjects";
import type { Subject } from "../../../types/database";

export function SubjectOverview({ subject }: { subject: Subject }) {
  const [stats, setStats] = useState({ notes: 0, tests: 0, assignments: 0, resources: 0, goals: 0 });
  useEffect(() => {
    let ok = true;
    (async () => {
      try {
        const [n, t, a, r, g] = await Promise.all([
          db.listNotes(subject.id), db.listTestResults(subject.id), db.listAssignments(subject.id), db.listResources(subject.id), db.listAcademicGoals(subject.id),
        ]);
        if (ok) setStats({ notes: n.length, tests: t.length, assignments: a.length, resources: r.length, goals: g.length });
      } catch { /* ignore in overview */ }
    })();
    return () => { ok = false; };
  }, [subject.id]);

  const items = [
    { label: "Notes", value: stats.notes, icon: BookOpen },
    { label: "Test results", value: stats.tests, icon: FlaskConical },
    { label: "Assignments", value: stats.assignments, icon: Briefcase },
    { label: "Resources", value: stats.resources, icon: FolderOpen },
    { label: "Goals", value: stats.goals, icon: Target },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {items.map((i) => (
          <Card key={i.label}><CardContent className="p-4"><div className="flex items-center gap-3"><div className="subject-tint rounded-lg border p-2" style={subjectColorVar(subject.color)}><i.icon size={16} /></div><div><p className="text-xl font-semibold">{i.value}</p><p className="text-xs text-text-muted">{i.label}</p></div></div></CardContent></Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Subject details</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
            <div><p className="text-text-muted">Teacher</p><p>{subject.teacher || "Not assigned"}</p></div>
            <div><p className="text-text-muted">Academic level</p><p>{subject.academicLevel || "Not specified"}</p></div>
            <div><p className="text-text-muted">Start date</p><p>{subject.startDate || "Not set"}</p></div>
            <div><p className="text-text-muted">Custom tags</p><p>{subject.customTags || "None"}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Quick guidance</CardTitle></CardHeader>
          <CardContent className="text-sm text-text-muted space-y-2">
            <p>Use the tabs above to manage notes, tests, assignments, resources, feedback, certificates, revision, goals, and history for this subject.</p>
            <p>All records you create here are stored locally in your ScholarOS database.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
