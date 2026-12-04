import { useEffect, useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { Input } from "../../components/ui/Input";
import { Button } from "../../components/ui/Button";
import type { CreateSubjectInput, Subject } from "../../types/database";

const ICONS = ["BookOpen", "Calculator", "Microscope", "Landmark", "FlaskConical", "Briefcase", "GraduationCap", "Target"];
const COLORS = ["#4F46E5", "#059669", "#D97706", "#DC2626", "#2563EB", "#7C3AED", "#0891B2", "#475569"];

interface Props {
  open: boolean;
  onClose: () => void;
  subject?: Subject | null;
  onSubmit: (input: CreateSubjectInput) => Promise<void>;
}

export function SubjectFormModal({ open, onClose, subject, onSubmit }: Props) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("BookOpen");
  const [color, setColor] = useState("#4F46E5");
  const [description, setDescription] = useState("");
  const [teacher, setTeacher] = useState("");
  const [academicLevel, setAcademicLevel] = useState("");
  const [startDate, setStartDate] = useState("");
  const [customTags, setCustomTags] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(subject?.name ?? "");
    setIcon(subject?.icon ?? "BookOpen");
    setColor(subject?.color ?? "#4F46E5");
    setDescription(subject?.description ?? "");
    setTeacher(subject?.teacher ?? "");
    setAcademicLevel(subject?.academicLevel ?? "");
    setStartDate(subject?.startDate ?? "");
    setCustomTags(subject?.customTags ?? "");
    setError(null);
  }, [open, subject]);

  const handleSubmit = async () => {
    if (!name.trim()) { setError("Subject name is required."); return; }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ name: name.trim(), icon, color, description, teacher, academicLevel, startDate, customTags });
      onClose();
    } catch (e) {
      setError(typeof e === "string" ? e : e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "Failed to save subject.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={subject ? "Edit subject" : "Create subject"}
      description="Organize a subject workspace with the details you need."
      footer={<><Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button><Button variant="primary" onClick={() => void handleSubmit()} disabled={saving}>{saving ? "Saving..." : subject ? "Save changes" : "Create subject"}</Button></>}
    >
      <div className="space-y-4">
        {error && <div className="rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}
        <div>
          <label className="mb-1 block text-sm font-medium text-text" htmlFor="subject-name">Subject name *</label>
          <Input id="subject-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mathematics" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-text" htmlFor="subject-icon">Icon</label>
            <select id="subject-icon" value={icon} onChange={(e) => setIcon(e.target.value)} className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-text">
              {ICONS.map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-text">Color</label>
            <div className="flex flex-wrap gap-2 pt-1">
              {COLORS.map((c) => (
                <button key={c} type="button" aria-label={`Select color ${c}`} onClick={() => setColor(c)} className="h-7 w-7 rounded-full border-2" style={{ backgroundColor: c, borderColor: color === c ? "var(--text)" : "transparent" }} />
              ))}
            </div>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-text" htmlFor="subject-desc">Description</label>
          <textarea id="subject-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-20 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text" placeholder="What is this subject about?" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="mb-1 block text-sm font-medium text-text" htmlFor="subject-teacher">Teacher</label><Input id="subject-teacher" value={teacher} onChange={(e) => setTeacher(e.target.value)} /></div>
          <div><label className="mb-1 block text-sm font-medium text-text" htmlFor="subject-level">Academic level</label><Input id="subject-level" value={academicLevel} onChange={(e) => setAcademicLevel(e.target.value)} placeholder="e.g. Grade 11 / IGCSE" /></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="mb-1 block text-sm font-medium text-text" htmlFor="subject-start">Start date</label><Input id="subject-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
          <div><label className="mb-1 block text-sm font-medium text-text" htmlFor="subject-tags">Custom tags</label><Input id="subject-tags" value={customTags} onChange={(e) => setCustomTags(e.target.value)} placeholder="comma-separated" /></div>
        </div>
      </div>
    </Modal>
  );
}
