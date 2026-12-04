import { useState } from "react";
import { BookOpen, Plus, Pencil, Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card, CardContent } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { ConfirmDialog } from "../../components/feedback/ConfirmDialog";
import { SubjectFormModal } from "./SubjectFormModal";
import { useSubjectStore } from "../../stores/subjectStore";
import type { Subject } from "../../types/database";

export function SubjectsPage() {
  const navigate = useNavigate();
  const { subjects, archivedSubjects, loading, error, createSubject, updateSubject, archiveSubject, restoreSubject, deleteSubject } = useSubjectStore();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [archiving, setArchiving] = useState<Subject | null>(null);
  const [restoring, setRestoring] = useState<Subject | null>(null);
  const [deleting, setDeleting] = useState<Subject | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>, close: () => void) => {
    setBusy(true);
    try { await fn(); close(); } finally { setBusy(false); }
  };

  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        title="My Subjects"
        description="Create and manage subject workspaces. Subjects are stored locally in your ScholarOS database."
        actions={<Button variant="primary" onClick={() => setCreateOpen(true)}><Plus size={16} /> Add subject</Button>}
      />

      {error && <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}

      {loading && subjects.length === 0 ? (
        <div className="text-sm text-text-muted">Loading subjects...</div>
      ) : subjects.length === 0 ? (
        <EmptyState icon={BookOpen} title="No subjects yet" description="Create your first subject to start organizing notes, assignments, tests, resources, and more." action={<Button variant="primary" onClick={() => setCreateOpen(true)}><Plus size={16} /> Create subject</Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {subjects.map((subject) => (
            <Card key={subject.id} className="overflow-hidden">
              <CardContent className="p-0">
                <button onClick={() => navigate(`/subjects/${subject.id}`)} className="w-full p-5 text-left hover:bg-surface-hover transition-colors">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ color: subject.color, backgroundColor: `color-mix(in srgb, ${subject.color} 14%, transparent)` }}>
                        <BookOpen size={18} />
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium text-text truncate">{subject.name}</p>
                        <p className="text-sm text-text-muted truncate">{subject.teacher || subject.academicLevel || "No teacher assigned"}</p>
                      </div>
                    </div>
                    <Badge tone="primary">Active</Badge>
                  </div>
                  {subject.description && <p className="mt-3 text-sm text-text-muted line-clamp-2">{subject.description}</p>}
                </button>
                <div className="flex items-center gap-1 border-t border-border px-3 py-2">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(subject)} aria-label={`Edit ${subject.name}`}><Pencil size={14} /> Edit</Button>
                  <Button variant="ghost" size="sm" onClick={() => setArchiving(subject)} aria-label={`Archive ${subject.name}`}><Archive size={14} /> Archive</Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleting(subject)} aria-label={`Delete ${subject.name}`}><Trash2 size={14} /> Delete</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {archivedSubjects.length > 0 && (
        <div className="mt-10">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-faint">Archived subjects</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {archivedSubjects.map((subject) => (
              <Card key={subject.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-medium text-text truncate">{subject.name}</p>
                    <p className="text-xs text-text-muted">Archived</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setRestoring(subject)}><ArchiveRestore size={14} /> Restore</Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeleting(subject)}><Trash2 size={14} /></Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <SubjectFormModal open={createOpen} onClose={() => setCreateOpen(false)} onSubmit={async (input) => { await createSubject(input); }} />
      <SubjectFormModal open={!!editing} subject={editing} onClose={() => setEditing(null)} onSubmit={async (input) => { if (editing) await updateSubject({ ...input, id: editing.id, status: editing.status }); }} />

      <ConfirmDialog
        open={!!archiving}
        title="Archive subject?"
        description={archiving ? `Archive "${archiving.name}"? It will be removed from active views but its records will remain in the local database. You can restore it later.` : ""}
        confirmLabel="Archive"
        onClose={() => setArchiving(null)}
        loading={busy}
        onConfirm={() => { if (archiving) void run(() => archiveSubject(archiving), () => setArchiving(null)); }}
      />
      <ConfirmDialog
        open={!!restoring}
        title="Restore subject?"
        description={restoring ? `Restore "${restoring.name}" to your active subjects?` : ""}
        confirmLabel="Restore"
        onClose={() => setRestoring(null)}
        loading={busy}
        onConfirm={() => { if (restoring) void run(() => restoreSubject(restoring), () => setRestoring(null)); }}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete subject permanently?"
        description={deleting ? `Permanently delete "${deleting.name}" and its associated records (notes, assignments, test results, resources, feedback, revision topics, goals, timetable entries, and related activity logs) from the local database. This cannot be undone. Consider archiving instead if you may need it later.` : ""}
        confirmLabel="Delete permanently"
        destructive
        onClose={() => setDeleting(null)}
        loading={busy}
        onConfirm={() => { if (deleting) void run(() => deleteSubject(deleting.id), () => setDeleting(null)); }}
      />
    </div>
  );
}
