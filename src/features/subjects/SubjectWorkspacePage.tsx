import { useCallback, useEffect, useState } from "react";
import { useParams, Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, BookOpen, Pencil, Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { EmptyState } from "../../components/ui/EmptyState";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { ConfirmDialog } from "../../components/feedback/ConfirmDialog";
import { SubjectFormModal } from "./SubjectFormModal";
import { db } from "../../lib/tauri/database";
import { useSubjectStore } from "../../stores/subjectStore";
import type { Subject } from "../../types/database";
import { cn } from "../../lib/utils";
import { SubjectOverview } from "./workspace/SubjectOverview";
import { NotesSection } from "./workspace/NotesSection";
import { TestResultsSection } from "./workspace/TestResultsSection";
import { AssignmentsSection } from "./workspace/AssignmentsSection";
import { ResourcesSection } from "./workspace/ResourcesSection";
import { FeedbackSection } from "./workspace/FeedbackSection";
import { CertificatesSection } from "./workspace/CertificatesSection";
import { RevisionSection } from "./workspace/RevisionSection";
import { GoalsSection } from "./workspace/GoalsSection";
import { HistorySection } from "./workspace/HistorySection";

const tabs = ["Overview","Notes","Test Results","Assignments","Resources","Feedback","Certificates","Revision","Goals","History"] as const;
type Tab = typeof tabs[number];

export function SubjectWorkspacePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { updateSubject, archiveSubject, restoreSubject, deleteSubject } = useSubjectStore();
  const [subject, setSubject] = useState<Subject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("Overview");
  const [editOpen, setEditOpen] = useState(false);
  const [confirm, setConfirm] = useState<"archive" | "restore" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true); setError(null);
    try { setSubject(await db.getSubject(id)); }
    catch (e) { setError(typeof e === "string" ? e : e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "Failed to load subject."); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const requested = (searchParams.get("tab") || "").toLowerCase();
    const map: Record<string, Tab> = { overview: "Overview", notes: "Notes", "test-results": "Test Results", tests: "Test Results", assignments: "Assignments", resources: "Resources", feedback: "Feedback", certificates: "Certificates", revision: "Revision", goals: "Goals", history: "History" };
    setTab(map[requested] || "Overview");
  }, [id, searchParams]);

  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } finally { setBusy(false); } };

  if (loading) return <div className="p-6 lg:p-8 text-sm text-text-muted">Loading subject...</div>;
  if (error || !subject) {
    return (
      <div className="p-6 lg:p-8">
        <PageHeader title="Subject not found" description={error || "The requested subject could not be found."} />
        <EmptyState icon={BookOpen} title="Subject unavailable" description="Select a subject from the sidebar or subjects page." action={<Button onClick={() => navigate("/subjects")}>Go to subjects</Button>} />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <Link to="/subjects" className="mb-4 inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text"><ArrowLeft size={14} /> Back to subjects</Link>
      <PageHeader
        eyebrow="Subject workspace"
        title={subject.name}
        description={subject.description || "No description added yet."}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Badge tone={subject.status === "active" ? "primary" : "default"}>{subject.status}</Badge>
            <Button variant="ghost" size="sm" onClick={() => setEditOpen(true)}><Pencil size={14} /> Edit</Button>
            {subject.status === "active"
              ? <Button variant="ghost" size="sm" onClick={() => setConfirm("archive")}><Archive size={14} /> Archive</Button>
              : <Button variant="ghost" size="sm" onClick={() => setConfirm("restore")}><ArchiveRestore size={14} /> Restore</Button>}
            <Button variant="ghost" size="sm" onClick={() => setConfirm("delete")}><Trash2 size={14} /> Delete</Button>
          </div>
        }
      />

      <div className="mb-6 flex flex-wrap gap-1 border-b border-border">
        {tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("px-3 py-2 text-sm border-b-2 -mb-px transition-colors", tab === t ? "border-primary text-text font-medium" : "border-transparent text-text-muted hover:text-text")}>{t}</button>
        ))}
      </div>

      {tab === "Overview" && <SubjectOverview subject={subject} />}
      {tab === "Notes" && <NotesSection subjectId={subject.id} />}
      {tab === "Test Results" && <TestResultsSection subjectId={subject.id} />}
      {tab === "Assignments" && <AssignmentsSection subjectId={subject.id} />}
      {tab === "Resources" && <ResourcesSection subjectId={subject.id} />}
      {tab === "Feedback" && <FeedbackSection subjectId={subject.id} />}
      {tab === "Certificates" && <CertificatesSection subjectId={subject.id} />}
      {tab === "Revision" && <RevisionSection subjectId={subject.id} />}
      {tab === "Goals" && <GoalsSection subjectId={subject.id} />}
      {tab === "History" && <HistorySection subjectId={subject.id} />}

      <SubjectFormModal open={editOpen} subject={subject} onClose={() => setEditOpen(false)} onSubmit={async (input) => { await updateSubject({ ...input, id: subject.id, status: subject.status }); await load(); }} />
      <ConfirmDialog open={confirm === "archive"} title="Archive subject?" description={`Archive "${subject.name}"? It will be removed from active views but records remain locally.`} confirmLabel="Archive" onClose={() => setConfirm(null)} loading={busy} onConfirm={() => run(async () => { await archiveSubject(subject); setConfirm(null); await load(); })} />
      <ConfirmDialog open={confirm === "restore"} title="Restore subject?" description={`Restore "${subject.name}" to active subjects?`} confirmLabel="Restore" onClose={() => setConfirm(null)} loading={busy} onConfirm={() => run(async () => { await restoreSubject(subject); setConfirm(null); await load(); })} />
      <ConfirmDialog open={confirm === "delete"} title="Delete subject permanently?" description={`Permanently delete "${subject.name}" and its associated records from the local database. This cannot be undone.`} confirmLabel="Delete permanently" destructive onClose={() => setConfirm(null)} loading={busy} onConfirm={() => run(async () => { await deleteSubject(subject.id); setConfirm(null); navigate("/subjects"); })} />
    </div>
  );
}
