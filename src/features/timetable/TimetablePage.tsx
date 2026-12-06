import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card, CardContent } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Modal } from "../../components/ui/Modal";
import { EmptyState } from "../../components/ui/EmptyState";
import { SubjectDot } from "../../components/ui/SubjectAvatar";
import { ConfirmDialog } from "../../components/feedback/ConfirmDialog";
import { db } from "../../lib/tauri/database";
import { normalizeHexColor } from "../../lib/subjects";
import { useSubjectStore } from "../../stores/subjectStore";
import type { TimetableEntry } from "../../types/database";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function TimetablePage() {
  const subjects = useSubjectStore((s) => s.subjects);
  const [items, setItems] = useState<TimetableEntry[]>([]);
  const [view, setView] = useState<"week" | "day">("week");
  const [day, setDay] = useState(new Date().getDay());
  const [editing, setEditing] = useState<Partial<TimetableEntry> | null>(null);
  const [deleting, setDeleting] = useState<TimetableEntry | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => { try { setItems(await db.listTimetableEntries()); } catch (e: any) { setError(e?.message || String(e)); } }, []);
  useEffect(() => { void load(); }, [load]);

  const byDay = useMemo(() => DAYS.map((_, i) => items.filter((x) => x.dayOfWeek === i)), [items]);
  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);

  const save = async () => {
    if (!editing?.subjectId || !editing.startTime || !editing.endTime) { setError("Subject, start time, and end time are required."); return; }
    setError(null);
    try {
      await db.saveTimetableEntry({ id: editing.id, subjectId: editing.subjectId, className: editing.className || undefined, teacher: editing.teacher || undefined, dayOfWeek: editing.dayOfWeek ?? 0, startTime: editing.startTime, endTime: editing.endTime, location: editing.location || undefined, notes: editing.notes || undefined });
      setEditing(null); await load();
    } catch (e: any) { setError(e?.message || String(e)); }
  };

  const openNew = (d = day) => setEditing({ subjectId: subjects[0]?.id || "", dayOfWeek: d, startTime: "08:00", endTime: "09:00" });

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Timetable" description="Manage your weekly class schedule. All entries are stored locally." actions={<div className="flex gap-2"><div className="rounded-md border border-border p-1 flex"><Button variant={view === "week" ? "secondary" : "ghost"} size="sm" onClick={() => setView("week")}>Week</Button><Button variant={view === "day" ? "secondary" : "ghost"} size="sm" onClick={() => setView("day")}>Day</Button></div><Button variant="primary" onClick={() => openNew()} disabled={subjects.length === 0}><Plus size={16} /> Add entry</Button></div>} />
      {error && <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}
      {subjects.length === 0 ? <EmptyState icon={Plus} title="Create a subject first" description="Timetable entries must be linked to a subject." /> : view === "week" ? (
        <div className="grid gap-3 xl:grid-cols-7 md:grid-cols-2">
          {DAYS.map((name, i) => (
            <Card key={name}><CardContent className="p-3"><div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">{name.slice(0,3)}</p><button className="text-text-muted hover:text-text" onClick={() => openNew(i)}><Plus size={14} /></button></div><div className="space-y-2">{byDay[i].length === 0 ? <p className="text-xs text-text-faint">No classes</p> : byDay[i].map((e) => { const s = subjectMap[e.subjectId]; return (
              <div key={e.id} className="rounded-md border border-border p-2 text-xs" style={{ borderLeftColor: normalizeHexColor(s?.color), borderLeftWidth: 3 }}>
                <p className="font-medium truncate">{s?.name || "Subject"}</p><p className="text-text-muted">{e.startTime}-{e.endTime}</p>{e.location && <p className="text-text-muted truncate">{e.location}</p>}
                <div className="mt-1 flex gap-1"><button onClick={() => setEditing(e)} className="text-text-muted hover:text-text"><Pencil size={12} /></button><button onClick={() => setDeleting(e)} className="text-text-muted hover:text-danger"><Trash2 size={12} /></button></div>
              </div>); })}</div></CardContent></Card>
          ))}
        </div>
      ) : (
        <div>
          <div className="mb-4 flex gap-2 flex-wrap">{DAYS.map((n, i) => <Button key={n} size="sm" variant={day === i ? "secondary" : "ghost"} onClick={() => setDay(i)}>{n.slice(0,3)}</Button>)}</div>
          <div className="space-y-2">{byDay[day].length === 0 ? <EmptyState icon={Plus} title="No classes this day" description="Add a timetable entry for this day." /> : byDay[day].map((e) => { const s = subjectMap[e.subjectId]; return (
            <div key={e.id} className="flex items-center justify-between rounded-lg border border-border bg-surface p-4"><div><p className="flex items-center gap-2 font-medium"><SubjectDot color={s?.color} />{s?.name || "Subject"} {e.className ? `· ${e.className}` : ""}</p><p className="text-sm text-text-muted">{e.startTime}-{e.endTime}{e.location ? ` · ${e.location}` : ""}{e.teacher ? ` · ${e.teacher}` : ""}</p></div><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={() => setEditing(e)}><Pencil size={14} /></Button><Button variant="ghost" size="icon" onClick={() => setDeleting(e)}><Trash2 size={14} /></Button></div></div>
          ); })}</div>
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit timetable entry" : "Add timetable entry"} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="mb-1 block text-sm font-medium">Subject</label><Select value={editing?.subjectId || ""} onChange={(e) => setEditing((s) => ({ ...s, subjectId: e.target.value }))}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
          <div><label className="mb-1 block text-sm font-medium">Day</label><Select value={editing?.dayOfWeek ?? 0} onChange={(e) => setEditing((s) => ({ ...s, dayOfWeek: Number(e.target.value) }))}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</Select></div>
          <div><label className="mb-1 block text-sm font-medium">Class name</label><Input value={editing?.className || ""} onChange={(e) => setEditing((s) => ({ ...s, className: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Start time</label><Input type="time" value={editing?.startTime || ""} onChange={(e) => setEditing((s) => ({ ...s, startTime: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">End time</label><Input type="time" value={editing?.endTime || ""} onChange={(e) => setEditing((s) => ({ ...s, endTime: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Location</label><Input value={editing?.location || ""} onChange={(e) => setEditing((s) => ({ ...s, location: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium">Teacher</label><Input value={editing?.teacher || ""} onChange={(e) => setEditing((s) => ({ ...s, teacher: e.target.value }))} /></div>
        </div>
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete timetable entry?" description="Remove this class from your timetable?" confirmLabel="Delete" destructive onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) { await db.deleteTimetableEntry(deleting.id); setDeleting(null); await load(); } }} />
    </div>
  );
}
