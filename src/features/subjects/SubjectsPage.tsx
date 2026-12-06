import { useMemo, useState } from "react";
import {
  BookOpen, Plus, Pencil, Archive, ArchiveRestore, Trash2, Star, Search,
  FolderPlus, Folder, ChevronDown, ChevronRight, ChevronUp, ChevronDown as ChevronDownIcon,
  Clock, SlidersHorizontal,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card, CardContent } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { SubjectAvatar } from "../../components/ui/SubjectAvatar";
import { ConfirmDialog } from "../../components/feedback/ConfirmDialog";
import { Modal } from "../../components/ui/Modal";
import { Field } from "../../components/ui/Field";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { SubjectFormModal } from "./SubjectFormModal";
import { useSubjectStore } from "../../stores/subjectStore";
import { useCollapsedGroups } from "../../lib/subjectGroups";
import { cn } from "../../lib/utils";
import type { Subject, SubjectGroup } from "../../types/database";

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong. Please try again.";
}

function timeAgo(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

interface SubjectCardProps {
  subject: Subject;
  groups: SubjectGroup[];
  organize: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onMoveToGroup: (groupId: string | null) => void;
}

function SubjectCard({
  subject, groups, organize, canMoveUp, canMoveDown,
  onOpen, onEdit, onArchive, onDelete, onToggleFavorite, onMoveUp, onMoveDown, onMoveToGroup,
}: SubjectCardProps) {
  return (
    <Card className="overflow-hidden" style={{ borderTopColor: subject.color, borderTopWidth: 3 }}>
      <CardContent className="p-0">
        <div className="flex items-start gap-2 p-5 pb-3">
          <button onClick={onOpen} className="flex min-w-0 flex-1 items-start gap-3 text-left" aria-label={`Open ${subject.name}`}>
            <SubjectAvatar icon={subject.icon} color={subject.color} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate font-medium text-text">{subject.name}</p>
                {subject.isFavorite && <Star size={13} className="shrink-0 fill-current text-warning" aria-label="Favorite" />}
              </div>
              <p className="truncate text-sm text-text-muted">{subject.teacher || subject.academicLevel || "No teacher assigned"}</p>
              {subject.description && <p className="mt-2 line-clamp-2 text-sm text-text-muted">{subject.description}</p>}
            </div>
          </button>
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-pressed={subject.isFavorite}
            aria-label={subject.isFavorite ? `Remove ${subject.name} from favorites` : `Add ${subject.name} to favorites`}
            title={subject.isFavorite ? "Remove from favorites" : "Add to favorites"}
            className={cn(
              "shrink-0 rounded-md p-1.5 transition-colors hover:bg-bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              subject.isFavorite ? "text-warning" : "text-text-faint hover:text-text",
            )}
          >
            <Star size={17} className={subject.isFavorite ? "fill-current" : ""} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1 border-t border-border px-3 py-2">
          <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${subject.name}`}><Pencil size={14} /> Edit</Button>
          <Button variant="ghost" size="sm" onClick={onArchive} aria-label={`Archive ${subject.name}`}><Archive size={14} /> Archive</Button>
          <Button variant="ghost" size="sm" onClick={onDelete} aria-label={`Delete ${subject.name}`}><Trash2 size={14} /> Delete</Button>

          {organize && (
            <div className="ml-auto flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onMoveUp} disabled={!canMoveUp} aria-label={`Move ${subject.name} up`} title="Move up">
                <ChevronUp size={15} />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onMoveDown} disabled={!canMoveDown} aria-label={`Move ${subject.name} down`} title="Move down">
                <ChevronDownIcon size={15} />
              </Button>
              <Select
                value={subject.groupId ?? ""}
                onChange={(event) => onMoveToGroup(event.target.value ? event.target.value : null)}
                className="h-8 w-auto max-w-[10rem] text-xs"
                aria-label={`Move ${subject.name} to a group`}
                title="Move to group"
              >
                <option value="">Ungrouped</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>{group.name}</option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function SubjectsPage() {
  const navigate = useNavigate();
  const {
    subjects, archivedSubjects, groups, loading, error,
    createSubject, updateSubject, archiveSubject, restoreSubject, deleteSubject,
    createGroup, updateGroup, deleteGroup, reorderGroups, setFavorite, moveToGroup, reorderSubjects,
  } = useSubjectStore();

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [archiving, setArchiving] = useState<Subject | null>(null);
  const [restoring, setRestoring] = useState<Subject | null>(null);
  const [deleting, setDeleting] = useState<Subject | null>(null);
  const [deletingGroup, setDeletingGroup] = useState<SubjectGroup | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "favorites">("all");
  const [organize, setOrganize] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<SubjectGroup | null>(null);
  const [groupName, setGroupName] = useState("");
  const [groupBusy, setGroupBusy] = useState(false);
  const { collapsedGroups, toggleGroup } = useCollapsedGroups();

  const run = async (fn: () => Promise<void>, close: () => void) => {
    setBusy(true);
    setActionError(null);
    try { await fn(); close(); } catch (e) { setActionError(errorMessage(e)); } finally { setBusy(false); }
  };

  const guard = async (fn: () => Promise<void>) => {
    try { await fn(); setActionError(null); } catch (e) { setActionError(errorMessage(e)); }
  };

  const q = query.trim().toLowerCase();
  const searching = q.length > 0;
  const visible = useMemo(() => {
    const base = filter === "favorites" ? subjects.filter((subject) => subject.isFavorite) : subjects;
    if (!q) return base;
    return base.filter((subject) =>
      `${subject.name} ${subject.teacher ?? ""} ${subject.academicLevel ?? ""} ${subject.description ?? ""} ${subject.customTags ?? ""}`.toLowerCase().includes(q),
    );
  }, [subjects, filter, q]);

  const recents = useMemo(() => {
    if (searching || filter !== "all") return [];
    return subjects
      .filter((subject) => !!subject.lastOpenedAt)
      .sort((a, b) => (b.lastOpenedAt ?? "").localeCompare(a.lastOpenedAt ?? ""))
      .slice(0, 5);
  }, [subjects, searching, filter]);

  const hasGroups = groups.length > 0;
  const grouped = useMemo(() => {
    return groups.map((group) => ({
      group,
      subjects: visible.filter((subject) => subject.groupId === group.id),
    }));
  }, [groups, visible]);
  const ungrouped = useMemo(
    () => visible.filter((subject) => !subject.groupId || !groups.some((group) => group.id === subject.groupId)),
    [visible, groups],
  );

  const moveWithin = (sectionSubjects: Subject[], subject: Subject, direction: -1 | 1) => {
    const index = sectionSubjects.findIndex((item) => item.id === subject.id);
    const target = sectionSubjects[index + direction];
    if (!target) return;
    const orderedIds = subjects.map((item) => item.id);
    const from = orderedIds.indexOf(subject.id);
    const to = orderedIds.indexOf(target.id);
    if (from < 0 || to < 0) return;
    [orderedIds[from], orderedIds[to]] = [orderedIds[to], orderedIds[from]];
    void guard(() => reorderSubjects(orderedIds));
  };

  const moveGroup = (group: SubjectGroup, direction: -1 | 1) => {
    const index = groups.findIndex((item) => item.id === group.id);
    if (index < 0 || !groups[index + direction]) return;
    const orderedIds = groups.map((item) => item.id);
    [orderedIds[index], orderedIds[index + direction]] = [orderedIds[index + direction], orderedIds[index]];
    void guard(() => reorderGroups(orderedIds));
  };

  const openGroupModal = (group: SubjectGroup | null) => {
    setEditingGroup(group);
    setGroupName(group?.name ?? "");
    setGroupModalOpen(true);
  };

  const saveGroup = async () => {
    const name = groupName.trim();
    if (!name) return;
    setGroupBusy(true);
    setActionError(null);
    try {
      if (editingGroup) await updateGroup({ id: editingGroup.id, name, color: editingGroup.color ?? undefined });
      else await createGroup({ name });
      setGroupModalOpen(false);
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setGroupBusy(false);
    }
  };

  const renderCard = (subject: Subject, sectionSubjects: Subject[]) => {
    const index = sectionSubjects.findIndex((item) => item.id === subject.id);
    return (
      <SubjectCard
        key={subject.id}
        subject={subject}
        groups={groups}
        organize={organize}
        canMoveUp={index > 0}
        canMoveDown={index >= 0 && index < sectionSubjects.length - 1}
        onOpen={() => navigate(`/subjects/${subject.id}`)}
        onEdit={() => setEditing(subject)}
        onArchive={() => setArchiving(subject)}
        onDelete={() => setDeleting(subject)}
        onToggleFavorite={() => void guard(() => setFavorite(subject.id, !subject.isFavorite))}
        onMoveUp={() => moveWithin(sectionSubjects, subject, -1)}
        onMoveDown={() => moveWithin(sectionSubjects, subject, 1)}
        onMoveToGroup={(groupId) => void guard(() => moveToGroup(subject.id, groupId))}
      />
    );
  };

  const renderGrid = (sectionSubjects: Subject[]) => (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {sectionSubjects.map((subject) => renderCard(subject, sectionSubjects))}
    </div>
  );

  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        title="My Subjects"
        description="Organize subjects into groups, mark favorites, and keep your most-used subjects close. Everything is stored locally."
        actions={<Button variant="primary" onClick={() => setCreateOpen(true)}><Plus size={16} /> Add subject</Button>}
      />

      {(error || actionError) && (
        <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{actionError || error}</div>
      )}

      <div className="mb-6 flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search subjects..."
            aria-label="Search subjects"
            className="pl-8"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={filter} onChange={(event) => setFilter(event.target.value as "all" | "favorites")} aria-label="Filter subjects" className="w-auto">
            <option value="all">All subjects</option>
            <option value="favorites">Favorites only</option>
          </Select>
          <Button variant="secondary" size="sm" onClick={() => openGroupModal(null)}><FolderPlus size={14} /> New group</Button>
          <Button
            variant={organize ? "primary" : "secondary"}
            size="sm"
            onClick={() => setOrganize((value) => !value)}
            aria-pressed={organize}
          >
            <SlidersHorizontal size={14} /> {organize ? "Done organizing" : "Organize"}
          </Button>
        </div>
      </div>

      {organize && (
        <p className="mb-4 rounded-md border border-primary/20 bg-primary-soft/40 px-3 py-2 text-xs text-text-muted">
          Use the arrow buttons to reorder subjects, or the group selector to move a subject. Changes save automatically.
        </p>
      )}

      {recents.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-faint">
            <Clock size={13} /> Recently opened
          </h2>
          <div className="flex flex-wrap gap-2">
            {recents.map((subject) => (
              <button
                key={`recent-${subject.id}`}
                type="button"
                onClick={() => navigate(`/subjects/${subject.id}`)}
                className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-left text-sm transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <SubjectAvatar icon={subject.icon} color={subject.color} size="sm" />
                <span className="min-w-0">
                  <span className="block max-w-[12rem] truncate font-medium text-text">{subject.name}</span>
                  <span className="block text-[11px] text-text-faint">{timeAgo(subject.lastOpenedAt)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {loading && subjects.length === 0 ? (
        <div className="text-sm text-text-muted">Loading subjects...</div>
      ) : subjects.length === 0 ? (
        <EmptyState icon={BookOpen} title="No subjects yet" description="Create your first subject to start organizing notes, assignments, tests, resources, and more." action={<Button variant="primary" onClick={() => setCreateOpen(true)}><Plus size={16} /> Create subject</Button>} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={filter === "favorites" ? "No favorite subjects" : "No matching subjects"}
          description={filter === "favorites" ? "Star a subject to keep it in your favorites." : "Try a different search term or group filter."}
        />
      ) : hasGroups ? (
        <div className="space-y-8">
          {grouped.map(({ group, subjects: members }) => {
            const isCollapsed = collapsedGroups.has(group.id);
            const index = groups.findIndex((item) => item.id === group.id);
            return (
              <section key={group.id}>
                <div className="mb-3 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-sm font-semibold text-text hover:bg-bg-muted/60"
                    aria-expanded={!isCollapsed}
                  >
                    {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                    <Folder size={15} className="text-text-faint" />
                    <span>{group.name}</span>
                    <Badge tone="default">{members.length}</Badge>
                  </button>
                  <div className="ml-auto flex items-center gap-0.5">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => moveGroup(group, -1)} disabled={index <= 0} aria-label={`Move ${group.name} up`} title="Move group up"><ChevronUp size={14} /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => moveGroup(group, 1)} disabled={index >= groups.length - 1} aria-label={`Move ${group.name} down`} title="Move group down"><ChevronDownIcon size={14} /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openGroupModal(group)} aria-label={`Rename ${group.name}`} title="Rename group"><Pencil size={13} /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-danger" onClick={() => setDeletingGroup(group)} aria-label={`Delete ${group.name}`} title="Delete group"><Trash2 size={13} /></Button>
                  </div>
                </div>
                {!isCollapsed && (
                  members.length > 0
                    ? renderGrid(members)
                    : <p className="rounded-md border border-dashed border-border px-3 py-4 text-sm text-text-faint">No subjects in this group yet. Use Organize to move subjects here.</p>
                )}
              </section>
            );
          })}

          <section>
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-text">
              <Folder size={15} className="text-text-faint" /> Ungrouped
              <Badge tone="default">{ungrouped.length}</Badge>
            </h2>
            {ungrouped.length > 0
              ? renderGrid(ungrouped)
              : <p className="rounded-md border border-dashed border-border px-3 py-4 text-sm text-text-faint">Every subject is in a group.</p>}
          </section>
        </div>
      ) : (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-text">{filter === "favorites" ? "Favorites" : "All subjects"}</h2>
          {renderGrid(visible)}
        </section>
      )}

      {archivedSubjects.length > 0 && (
        <div className="mt-10">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-faint">Archived subjects</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {archivedSubjects.map((subject) => (
              <Card key={subject.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <SubjectAvatar icon={subject.icon} color={subject.color} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-text">{subject.name}</p>
                      <p className="text-xs text-text-muted">Archived</p>
                    </div>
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

      <Modal
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        title={editingGroup ? "Rename subject group" : "New subject group"}
        description="Groups only change how subjects are organized. They never create duplicate subjects or move records."
        footer={<><Button variant="ghost" onClick={() => setGroupModalOpen(false)}>Cancel</Button><Button variant="primary" onClick={() => void saveGroup()} disabled={!groupName.trim() || groupBusy}>{editingGroup ? "Save group" : "Create group"}</Button></>}
      >
        <Field label="Group name" htmlFor="subject-group-name" required>
          <Input
            id="subject-group-name"
            value={groupName}
            onChange={(event) => setGroupName(event.target.value)}
            placeholder="e.g. Sciences, Mathematics, Humanities"
            maxLength={80}
            autoFocus
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void saveGroup(); } }}
          />
        </Field>
      </Modal>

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
      <ConfirmDialog
        open={!!deletingGroup}
        title="Delete subject group?"
        description={deletingGroup ? `Delete the group "${deletingGroup.name}"? Its subjects will not be deleted. They will simply become ungrouped and keep all of their records.` : ""}
        confirmLabel="Delete group"
        destructive
        onClose={() => setDeletingGroup(null)}
        loading={busy}
        onConfirm={() => { if (deletingGroup) void run(() => deleteGroup(deletingGroup.id), () => setDeletingGroup(null)); }}
      />
    </div>
  );
}
