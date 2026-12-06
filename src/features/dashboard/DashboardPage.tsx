import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  FolderOpen,
  Plus,
  StickyNote,
  Target,
  TrendingUp,
  AlertCircle,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { EmptyState } from "../../components/ui/EmptyState";
import { useUIStore } from "../../stores/uiStore";
import { useSubjectStore } from "../../stores/subjectStore";
import { formatLongDate } from "../../lib/utils";
import { db } from "../../lib/tauri/database";
import type { Assignment, TestResult } from "../../types/database";
import { SubjectFormModal } from "../subjects/SubjectFormModal";
import { DashboardCanvas } from "./DashboardCanvas";
import type { QuickActionKey } from "./widgets/config";

const QUICK_ADD_ACTIONS: { key: QuickActionKey; label: string; hint: string; icon: LucideIcon }[] = [
  { key: "add_subject", label: "Subject", hint: "Create a new subject workspace", icon: BookOpen },
  { key: "create_note", label: "Note", hint: "Open a subject's notes editor", icon: StickyNote },
  { key: "add_test_result", label: "Test result", hint: "Record a result in a subject", icon: FlaskConical },
  { key: "create_assignment", label: "Assignment", hint: "Add an assignment to a subject", icon: ClipboardList },
  { key: "add_resource", label: "Resource", hint: "Save a resource to a subject", icon: FolderOpen },
  { key: "create_goal", label: "Goal", hint: "Set a goal inside a subject", icon: Target },
];

const QUICK_ACTION_TABS: Record<Exclude<QuickActionKey, "add_subject">, string> = {
  create_note: "notes",
  add_test_result: "test-results",
  create_assignment: "assignments",
  add_resource: "resources",
  create_goal: "goals",
};

export function DashboardPage() {
  const displayName = useUIStore((s) => s.displayName);
  const subjects = useSubjectStore((s) => s.subjects);
  const createSubject = useSubjectStore((s) => s.createSubject);
  const navigate = useNavigate();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddAction, setQuickAddAction] = useState<QuickActionKey | null>(null);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [tests, setTests] = useState<TestResult[]>([]);
  const today = useMemo(() => formatLongDate(new Date()), []);

  const load = useCallback(async () => {
    try {
      const [a, t] = await Promise.all([db.listAllAssignments(), db.listAllTestResults()]);
      setAssignments(a);
      setTests(t);
    } catch { /* tolerate missing Tauri runtime in dev */ }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const upcomingAssessments = useMemo(() => {
    const now = new Date().toISOString().slice(0, 10);
    return tests.filter((test) => test.testDate && test.testDate >= now).length;
  }, [tests]);

  const stats = [
    { label: "Active subjects", value: subjects.length, icon: BookOpen },
    { label: "Completed assignments", value: assignments.filter((assignment) => assignment.status === "completed").length, icon: CheckCircle2 },
    { label: "Upcoming assessments", value: upcomingAssessments, icon: AlertCircle },
    { label: "Recorded test results", value: tests.length, icon: TrendingUp },
  ];

  const beginQuickAction = (action: QuickActionKey) => {
    setQuickAddOpen(false);
    if (action === "add_subject") {
      setSubjectModalOpen(true);
      return;
    }
    setQuickAddAction(action);
  };

  const chooseSubjectForAction = (subjectId: string) => {
    if (!quickAddAction || quickAddAction === "add_subject") return;
    navigate(`/subjects/${subjectId}?tab=${QUICK_ACTION_TABS[quickAddAction]}`);
    setQuickAddAction(null);
  };

  const currentAction = quickAddAction && quickAddAction !== "add_subject"
    ? QUICK_ADD_ACTIONS.find((action) => action.key === quickAddAction) ?? null
    : null;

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

      <DashboardCanvas onQuickAction={beginQuickAction} />

      <Modal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick add"
        description="Choose what you want to create. Records are always saved inside a subject workspace."
        footer={<Button onClick={() => setQuickAddOpen(false)}>Close</Button>}
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {QUICK_ADD_ACTIONS.map((action) => (
            <button
              key={action.key}
              type="button"
              onClick={() => beginQuickAction(action.key)}
              className="flex items-start gap-3 rounded-md border border-border px-3 py-2 text-left text-sm text-text transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary"><action.icon size={15} /></span>
              <span className="min-w-0">
                <span className="font-medium">{action.label}</span>
                <span className="block text-xs text-text-muted">{action.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </Modal>

      <Modal
        open={!!quickAddAction}
        onClose={() => setQuickAddAction(null)}
        title={currentAction ? `Add ${currentAction.label.toLowerCase()}` : "Choose a subject"}
        description={currentAction ? "Choose a subject workspace to open the right editor." : undefined}
        footer={<Button variant="ghost" onClick={() => setQuickAddAction(null)}>Cancel</Button>}
      >
        {subjects.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No subjects yet"
            description="Create a subject first, then add notes, assignments, tests, resources, and goals inside it."
            action={<Button variant="primary" onClick={() => { setQuickAddAction(null); setSubjectModalOpen(true); }}><Plus size={16} /> Add subject</Button>}
          />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {subjects.map((subject) => (
              <button
                key={subject.id}
                type="button"
                onClick={() => chooseSubjectForAction(subject.id)}
                className="flex items-center gap-3 rounded-md border border-border px-3 py-2 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: subject.color }} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-text">{subject.name}</span>
                  <span className="block truncate text-xs text-text-muted">{subject.teacher || subject.academicLevel || "Subject workspace"}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </Modal>

      <SubjectFormModal open={subjectModalOpen} onClose={() => setSubjectModalOpen(false)} onSubmit={async (input) => { await createSubject(input); }} />
    </div>
  );
}
