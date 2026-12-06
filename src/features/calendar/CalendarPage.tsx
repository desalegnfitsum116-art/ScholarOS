import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Download, Upload } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card, CardContent } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Textarea } from "../../components/ui/Textarea";
import { Modal } from "../../components/ui/Modal";
import { ConfirmDialog } from "../../components/feedback/ConfirmDialog";
import { db } from "../../lib/tauri/database";
import { cn } from "../../lib/utils";
import { subjectColorVar } from "../../lib/subjects";
import { useSubjectStore } from "../../stores/subjectStore";
import type { CalendarEvent } from "../../types/database";

function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth() + 1, 0); }
function fmtDate(d: Date) { return d.toISOString().slice(0, 10); }
function parseIcsDate(v: string) { const m = v.replace(/[^0-9TZ]/g, ""); if (m.length >= 8) return `${m.slice(0,4)}-${m.slice(4,6)}-${m.slice(6,8)}${m.includes("T") && m.length>=13 ? `T${m.slice(9,11)}:${m.slice(11,13)}` : "T00:00"}`; return ""; }

export function CalendarPage() {
  const subjects = useSubjectStore((s) => s.subjects);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [cursor, setCursor] = useState(new Date());
  const [view, setView] = useState<"month" | "week" | "day">("month");
  const [editing, setEditing] = useState<Partial<CalendarEvent> | null>(null);
  const [deleting, setDeleting] = useState<CalendarEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => { try { setEvents(await db.listCalendarEvents()); } catch (e: any) { setError(e?.message || String(e)); } }, []);
  useEffect(() => { void load(); }, [load]);
  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);

  const monthDays = useMemo(() => {
    const first = startOfMonth(cursor); const last = endOfMonth(cursor);
    const start = new Date(first); start.setDate(first.getDate() - first.getDay());
    const days: Date[] = []; for (let d = new Date(start); days.length < 42; d.setDate(d.getDate() + 1)) days.push(new Date(d));
    return { days, last };
  }, [cursor]);

  const eventsForDate = (d: string) => events.filter((e) => e.startAt.slice(0,10) === d);

  const save = async () => {
    if (!editing?.title?.trim() || !editing.startAt) { setError("Title and start date/time are required."); return; }
    setError(null);
    try {
      await db.saveCalendarEvent({ id: editing.id, subjectId: editing.subjectId || undefined, title: editing.title.trim(), description: editing.description || undefined, eventType: editing.eventType || "event", startAt: editing.startAt, endAt: editing.endAt || undefined, allDay: !!editing.allDay });
      setEditing(null); await load();
    } catch (e: any) { setError(e?.message || String(e)); }
  };

  const exportIcs = () => {
    const lines = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//ScholarOS//EN"];
    events.forEach((e) => { lines.push("BEGIN:VEVENT",`UID:${e.id}@scholaros`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,"").split(".")[0]}Z`,`DTSTART:${e.startAt.replace(/[-:]/g,"")}`,`SUMMARY:${e.title.replace(/[,;]/g," ")}`,"END:VEVENT"); });
    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "scholaros-calendar.ics"; a.click(); URL.revokeObjectURL(a.href);
  };

  const importIcs = async (file: File) => {
    const text = await file.text();
    const blocks = text.split("BEGIN:VEVENT").slice(1);
    for (const b of blocks) {
      const summary = b.match(/SUMMARY:(.*)/)?.[1]?.trim();
      const dtstart = b.match(/DTSTART[^:]*:(.*)/)?.[1]?.trim();
      if (!summary || !dtstart) continue;
      const startAt = parseIcsDate(dtstart);
      if (!startAt) continue;
      await db.saveCalendarEvent({ title: summary, startAt, eventType: "imported", sourceType: "ics" });
    }
    await load();
  };

  const selectedDay = fmtDate(cursor);
  const visibleEvents = view === "month" ? events : events.filter((e) => e.startAt.slice(0,10) === selectedDay);

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Calendar" description="Local academic calendar with optional ICS import/export. External Google/Microsoft sync requires provider app registration and is not built-in by default; use ICS import/export for a local-first workflow." actions={<div className="flex gap-2 flex-wrap"><Button variant="ghost" onClick={exportIcs}><Download size={16} /> Export ICS</Button><label className="inline-flex"><input type="file" accept=".ics,text/calendar" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importIcs(f); e.currentTarget.value=""; }} /><span className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3.5 h-9 text-sm cursor-pointer hover:bg-surface-hover"><Upload size={16} /> Import ICS</span></label><Button variant="primary" onClick={() => setEditing({ title: "", startAt: `${selectedDay}T09:00`, eventType: "event" })}><Plus size={16} /> Add event</Button></div>} />
      {error && <div className="mb-4 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}
      <div className="mb-4 flex items-center gap-2"><Button variant="ghost" size="sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth()-1, 1))}>Prev</Button><div className="min-w-40 text-center font-medium">{cursor.toLocaleString(undefined,{month:"long",year:"numeric"})}</div><Button variant="ghost" size="sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth()+1, 1))}>Next</Button><div className="ml-auto flex gap-1">{(["month","week","day"] as const).map((v) => <Button key={v} size="sm" variant={view===v?"secondary":"ghost"} onClick={() => setView(v)}>{v}</Button>)}</div></div>

      {view === "month" ? (
        <div className="grid grid-cols-7 gap-px rounded-lg border border-border bg-border overflow-hidden">
          {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d) => <div key={d} className="bg-bg-subtle p-2 text-xs font-medium text-text-muted">{d}</div>)}
          {monthDays.days.map((d) => { const ds = fmtDate(d); const dayEvents = eventsForDate(ds); const inMonth = d.getMonth()===cursor.getMonth(); return (
            <button key={ds+d.getMonth()} onClick={() => { setCursor(d); }} className={`min-h-24 bg-surface p-2 text-left hover:bg-surface-hover ${inMonth?"":"opacity-40"}`}>
              <div className="text-xs text-text-muted">{d.getDate()}</div>
              <div className="mt-1 space-y-1">{dayEvents.slice(0,2).map((e) => { const subject = e.subjectId ? subjectMap[e.subjectId] : undefined; return <div key={e.id} className={cn("truncate rounded border px-1 py-0.5 text-[11px]", subject ? "subject-tint" : "bg-primary-soft text-primary")} style={subject ? subjectColorVar(subject.color) : undefined}>{e.title}</div>; })}{dayEvents.length>2 && <div className="text-[11px] text-text-muted">+{dayEvents.length-2} more</div>}</div>
            </button>
          ); })}
        </div>
      ) : (
        <Card><CardContent className="p-4 space-y-2">{visibleEvents.length===0 ? <p className="text-sm text-text-muted">No events for {selectedDay}.</p> : visibleEvents.map((e) => <div key={e.id} className="flex items-center justify-between rounded-md border border-border p-3"><div><p className="font-medium">{e.title}</p><p className="text-sm text-text-muted">{e.startAt.replace("T"," ")}{e.eventType?` · ${e.eventType}`:""}</p></div><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={() => setEditing(e)}><Pencil size={14} /></Button><Button variant="ghost" size="icon" onClick={() => setDeleting(e)}><Trash2 size={14} /></Button></div></div>)}</CardContent></Card>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id?"Edit event":"Add event"} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => void save()}>Save</Button></>}>
        <div className="space-y-3">
          <div><label className="mb-1 block text-sm font-medium">Title</label><Input value={editing?.title||""} onChange={(e)=>setEditing(s=>({...s,title:e.target.value}))} /></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-sm font-medium">Start</label><Input type="datetime-local" value={editing?.startAt||""} onChange={(e)=>setEditing(s=>({...s,startAt:e.target.value}))} /></div><div><label className="mb-1 block text-sm font-medium">End</label><Input type="datetime-local" value={editing?.endAt||""} onChange={(e)=>setEditing(s=>({...s,endAt:e.target.value}))} /></div></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-sm font-medium">Type</label><Select value={editing?.eventType||"event"} onChange={(e)=>setEditing(s=>({...s,eventType:e.target.value}))}><option value="event">Event</option><option value="assignment">Assignment</option><option value="test">Test</option><option value="exam">Exam</option><option value="study">Study session</option><option value="reminder">Reminder</option></Select></div><div><label className="mb-1 block text-sm font-medium">Subject</label><Select value={editing?.subjectId||""} onChange={(e)=>setEditing(s=>({...s,subjectId:e.target.value||undefined}))}><option value="">None</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</Select></div></div>
          <div><label className="mb-1 block text-sm font-medium">Description</label><Textarea value={editing?.description||""} onChange={(e)=>setEditing(s=>({...s,description:e.target.value}))} /></div>
        </div>
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete event?" description={`Delete "${deleting?.title}"?`} confirmLabel="Delete" destructive onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) { await db.deleteCalendarEvent(deleting.id); setDeleting(null); await load(); } }} />
    </div>
  );
}
