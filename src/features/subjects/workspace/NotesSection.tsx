import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Plus, Pencil, Trash2, Pin, PinOff, Search, Folder, FolderPlus, Eye,
  Bold, Italic, Heading, List, FileText,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card, CardContent } from "../../../components/ui/Card";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { Textarea } from "../../../components/ui/Textarea";
import { Modal } from "../../../components/ui/Modal";
import { Badge } from "../../../components/ui/Badge";
import { EmptyState } from "../../../components/ui/EmptyState";
import { TagInput } from "../../../components/ui/TagInput";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import { toast } from "../../../stores/toastStore";
import { formatDateTime } from "../../../lib/records";
import { cn } from "../../../lib/utils";
import type { Note, NoteFolder } from "../../../types/database";
import { NotePreview } from "./NoteContent";

function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong. Please try again.";
}

export function NotesSection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<Note[]>([]);
  const [folders, setFolders] = useState<NoteFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Note> | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const [deletingFolder, setDeletingFolder] = useState<NoteFolder | null>(null);
  const [previewing, setPreviewing] = useState<Note | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<NoteFolder | null>(null);
  const [folderName, setFolderName] = useState("");
  const [folderSaving, setFolderSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [notes, noteFolders] = await Promise.all([
        db.listNotes(subjectId),
        db.listNoteFolders(subjectId),
      ]);
      setItems(notes);
      setFolders(noteFolders);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [subjectId]);
  useEffect(() => { void load(); }, [load]);

  const folderName_ = useMemo(
    () => Object.fromEntries(folders.map((folder) => [folder.id, folder.name])),
    [folders],
  );
  const allTags = useMemo(
    () => Array.from(new Set(items.flatMap((note) => note.tags))).sort((a, b) => a.localeCompare(b)),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((note) => {
      if (folderFilter === "unfiled" && note.folderId) return false;
      if (folderFilter !== "all" && folderFilter !== "unfiled" && note.folderId !== folderFilter) return false;
      if (tagFilter !== "all" && !note.tags.includes(tagFilter)) return false;
      if (!q) return true;
      return `${note.title} ${note.content} ${note.tags.join(" ")}`.toLowerCase().includes(q);
    });
  }, [items, query, folderFilter, tagFilter]);

  const activeFilterLabel =
    folderFilter === "all" ? "All notes" : folderFilter === "unfiled" ? "Unfiled" : folderName_[folderFilter] ?? "Folder";

  const save = async () => {
    if (!editing?.title?.trim()) return;
    const isNew = !editing.id;
    const title = editing.title.trim();
    setSaving(true);
    setError(null);
    try {
      await db.saveNote({
        id: editing.id,
        subjectId,
        title,
        content: editing.content ?? "",
        isPinned: !!editing.isPinned,
        folderId: editing.folderId ?? null,
        tags: editing.tags ?? [],
      });
      setEditing(null);
      await load();
      toast.success(isNew ? "Note created" : "Note updated", title);
    } catch (e) {
      setError(errorMessage(e));
      toast.error("Could not save note", errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (note: Note) => {
    try {
      await db.saveNote({
        id: note.id,
        subjectId,
        title: note.title,
        content: note.content,
        isPinned: !note.isPinned,
        folderId: note.folderId ?? null,
        tags: note.tags,
      });
      await load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const applyFormat = (before: string, after: string, block = false) => {
    const element = contentRef.current;
    if (!element) return;
    const value = editing?.content ?? "";
    const start = element.selectionStart;
    const end = element.selectionEnd;
    const selected = value.slice(start, end);
    const placeholder = selected || (block ? "List item" : "text");
    const inserted = block ? `${before}${placeholder}\n` : `${before}${placeholder}${after}`;
    const next = `${value.slice(0, start)}${inserted}${value.slice(end)}`;
    setEditing((state) => ({ ...state, content: next }));
    requestAnimationFrame(() => {
      element.focus();
      const position = start + inserted.length;
      element.setSelectionRange(position, position);
    });
  };

  const openFolderModal = (folder: NoteFolder | null) => {
    setEditingFolder(folder);
    setFolderName(folder?.name ?? "");
    setFolderModalOpen(true);
  };

  const saveFolder = async () => {
    const name = folderName.trim();
    if (!name) return;
    setFolderSaving(true);
    setError(null);
    try {
      await db.saveNoteFolder({ id: editingFolder?.id, subjectId, name });
      setFolderModalOpen(false);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setFolderSaving(false);
    }
  };

  const startNewNote = useCallback(() => {
    setEditing({
      title: "",
      content: "",
      isPinned: false,
      tags: [],
      folderId: folderFilter !== "all" && folderFilter !== "unfiled" ? folderFilter : null,
    });
  }, [folderFilter]);

  // The global Ctrl+N shortcut dispatches this event; only the mounted notes
  // section responds, so the shortcut stays context-aware.
  useEffect(() => {
    window.addEventListener("scholaros:new-note", startNewNote);
    return () => window.removeEventListener("scholaros:new-note", startNewNote);
  }, [startNewNote]);

  const emptyAction = (
    <Button variant="primary" onClick={startNewNote}>
      Create note
    </Button>
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Notes</h2>
          <p className="text-sm text-text-muted">Organize notes into folders, pin the important ones, and add tags for quick filtering.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => openFolderModal(null)}><FolderPlus size={15} /> New folder</Button>
          <Button variant="primary" onClick={startNewNote}>
            <Plus size={16} /> New note
          </Button>
        </div>
      </div>

      {error && <div className="mb-3 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}

      {folders.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFolderFilter("all")}
            className={cn("rounded-md px-2.5 py-1 text-xs font-medium", folderFilter === "all" ? "bg-primary-soft text-primary" : "bg-bg-muted text-text-muted hover:text-text")}
          >
            All notes ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFolderFilter("unfiled")}
            className={cn("rounded-md px-2.5 py-1 text-xs font-medium", folderFilter === "unfiled" ? "bg-primary-soft text-primary" : "bg-bg-muted text-text-muted hover:text-text")}
          >
            Unfiled
          </button>
          {folders.map((folder) => (
            <span
              key={folder.id}
              className={cn(
                "group inline-flex items-center rounded-md text-xs font-medium",
                folderFilter === folder.id ? "bg-primary-soft text-primary" : "bg-bg-muted text-text-muted hover:text-text",
              )}
            >
              <button type="button" onClick={() => setFolderFilter(folder.id)} className="inline-flex items-center gap-1 rounded-l-md px-2.5 py-1">
                <Folder size={12} /> {folder.name} ({items.filter((note) => note.folderId === folder.id).length})
              </button>
              <button type="button" onClick={() => openFolderModal(folder)} className="rounded-sm px-1 py-1 opacity-60 hover:opacity-100" aria-label={`Rename folder ${folder.name}`} title="Rename folder">
                <Pencil size={10} />
              </button>
              <button type="button" onClick={() => setDeletingFolder(folder)} className="rounded-r-md px-1 py-1 text-danger opacity-60 hover:opacity-100" aria-label={`Delete folder ${folder.name}`} title="Delete folder">
                <Trash2 size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <div className="mb-3 flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes, tags, and content..." className="pl-8" aria-label="Search notes" />
          </div>
          <Select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className="md:w-44" aria-label="Filter notes by tag">
            <option value="all">All tags</option>
            {allTags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
          </Select>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-text-muted">Loading notes...</p>
      ) : items.length === 0 ? (
        <EmptyState icon={FileText} title="No notes yet" description="Create notes for this subject to keep your study material organized." action={emptyAction} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="No matching notes" description="Try a different search term, folder, or tag." action={emptyAction} />
      ) : (
        <>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-faint">{activeFilterLabel} · {filtered.length}</p>
          <div className="grid gap-3 md:grid-cols-2">
            {filtered.map((note) => (
              <Card key={note.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <button className="min-w-0 flex-1 text-left" onClick={() => setPreviewing(note)}>
                      <div className="flex items-center gap-2">
                        {note.isPinned && <Pin size={13} className="shrink-0 text-primary" />}
                        <p className="truncate font-medium text-text">{note.title}</p>
                      </div>
                      <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm text-text-muted">{note.content || "No content"}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {note.folderId && folderName_[note.folderId] && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-text-faint"><Folder size={10} /> {folderName_[note.folderId]}</span>
                        )}
                        {note.tags.map((tag) => <Badge key={tag} tone="primary" className="text-[10px]">{tag}</Badge>)}
                      </div>
                    </button>
                    <div className="flex shrink-0 flex-col gap-0.5">
                      <Button variant="ghost" size="icon" aria-label={note.isPinned ? `Unpin ${note.title}` : `Pin ${note.title}`} onClick={() => void togglePin(note)}>
                        {note.isPinned ? <PinOff size={14} /> : <Pin size={14} />}
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={`Preview ${note.title}`} onClick={() => setPreviewing(note)}><Eye size={14} /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Edit ${note.title}`} onClick={() => setEditing(note)}><Pencil size={14} /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${note.title}`} onClick={() => setDeleting(note)}><Trash2 size={14} /></Button>
                    </div>
                  </div>
                  <p className="mt-2 border-t border-border pt-2 text-[11px] text-text-faint">Updated {formatDateTime(note.updatedAt)}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      <Modal
        open={!!editing}
        onClose={() => { setEditing(null); setShowPreview(false); }}
        title={editing?.id ? "Edit note" : "New note"}
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => { setEditing(null); setShowPreview(false); }}>Cancel</Button>
            <Button variant="primary" onClick={() => void save()} disabled={saving || !editing?.title?.trim()}>{saving ? "Saving..." : "Save"}</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium">Title</label>
            <Input value={editing?.title || ""} onChange={(e) => setEditing((state) => ({ ...state, title: e.target.value }))} placeholder="e.g. Chapter 4 — Cell division" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Folder</label>
              <Select value={editing?.folderId ?? ""} onChange={(e) => setEditing((state) => ({ ...state, folderId: e.target.value || null }))}>
                <option value="">Unfiled</option>
                {folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Tags</label>
              <TagInput value={editing?.tags ?? []} onChange={(tags) => setEditing((state) => ({ ...state, tags }))} />
            </div>
          </div>
          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-medium" htmlFor="note-content">Content</label>
              <div className="flex items-center gap-0.5">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => applyFormat("**", "**")} title="Bold" aria-label="Bold"><Bold size={13} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => applyFormat("*", "*")} title="Italic" aria-label="Italic"><Italic size={13} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => applyFormat("## ", "", true)} title="Heading" aria-label="Heading"><Heading size={13} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => applyFormat("- ", "", true)} title="Bullet list" aria-label="Bullet list"><List size={13} /></Button>
                <Button variant={showPreview ? "secondary" : "ghost"} size="sm" className="h-7" onClick={() => setShowPreview((value) => !value)}>
                  {showPreview ? "Write" : "Preview"}
                </Button>
              </div>
            </div>
            {showPreview ? (
              <div className="min-h-40 rounded-md border border-border bg-bg-subtle p-3">
                <NotePreview content={editing?.content ?? ""} />
              </div>
            ) : (
              <Textarea
                id="note-content"
                ref={contentRef}
                className="min-h-40"
                value={editing?.content || ""}
                onChange={(e) => setEditing((state) => ({ ...state, content: e.target.value }))}
                placeholder="Write your note... Use the toolbar for **bold**, *italic*, headings, and lists."
              />
            )}
            <p className="mt-1 text-xs text-text-faint">Formatting uses a lightweight markdown subset and is saved as plain text, so your existing notes stay readable.</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!editing?.isPinned} onChange={(e) => setEditing((state) => ({ ...state, isPinned: e.target.checked }))} /> Pin this note
          </label>
        </div>
      </Modal>

      <Modal open={!!previewing} onClose={() => setPreviewing(null)} title={previewing?.title || "Note preview"} wide footer={<><Button variant="ghost" onClick={() => { if (previewing) { setEditing(previewing); setPreviewing(null); } }}><Pencil size={14} /> Edit note</Button><Button onClick={() => setPreviewing(null)}>Close</Button></>}>
        {previewing && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {previewing.isPinned && <Badge tone="primary"><Pin size={11} className="mr-1" /> Pinned</Badge>}
              {previewing.folderId && folderName_[previewing.folderId] && <Badge><Folder size={11} className="mr-1" /> {folderName_[previewing.folderId]}</Badge>}
              {previewing.tags.map((tag) => <Badge key={tag} tone="primary">{tag}</Badge>)}
            </div>
            <NotePreview content={previewing.content} className="space-y-1" />
            <p className="border-t border-border pt-2 text-xs text-text-faint">Updated {formatDateTime(previewing.updatedAt)}</p>
          </div>
        )}
      </Modal>

      <Modal
        open={folderModalOpen}
        onClose={() => setFolderModalOpen(false)}
        title={editingFolder ? "Rename folder" : "New note folder"}
        description="Folders only organize notes. Deleting a folder never deletes its notes."
        footer={<><Button variant="ghost" onClick={() => setFolderModalOpen(false)}>Cancel</Button><Button variant="primary" onClick={() => void saveFolder()} disabled={!folderName.trim() || folderSaving}>{editingFolder ? "Save" : "Create folder"}</Button></>}
      >
        <label className="mb-1 block text-sm font-medium">Folder name</label>
        <Input value={folderName} onChange={(e) => setFolderName(e.target.value)} placeholder="e.g. Unit 1, Revision, Formulas" maxLength={80} autoFocus onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void saveFolder(); } }} />
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete note?"
        description={`Delete "${deleting?.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try { await db.deleteNote(deleting.id); toast.success("Note deleted", deleting.title); setDeleting(null); await load(); }
          catch (e) { setError(errorMessage(e)); }
        }}
      />

      <ConfirmDialog
        open={!!deletingFolder}
        title="Delete note folder?"
        description={deletingFolder ? `Delete the folder "${deletingFolder.name}"? Its notes will NOT be deleted — they become unfiled and keep their content and tags.` : ""}
        confirmLabel="Delete folder"
        destructive
        onClose={() => setDeletingFolder(null)}
        onConfirm={async () => {
          if (!deletingFolder) return;
          try {
            await db.deleteNoteFolder(deletingFolder.id);
            if (folderFilter === deletingFolder.id) setFolderFilter("all");
            setDeletingFolder(null);
            await load();
          } catch (e) {
            setError(errorMessage(e));
          }
        }}
      />
    </div>
  );
}
