import { useEffect, useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { ColorSwatchPicker } from "../../components/ui/ColorSwatchPicker";
import { SubjectAvatar } from "../../components/ui/SubjectAvatar";
import { cn } from "../../lib/utils";
import {
  DEFAULT_SUBJECT_COLOR,
  DEFAULT_SUBJECT_ICON,
  SUBJECT_COLOR_OPTIONS,
  SUBJECT_ICON_OPTIONS,
  normalizeHexColor,
} from "../../lib/subjects";
import type { CreateSubjectInput, Subject } from "../../types/database";

interface Props {
  open: boolean;
  onClose: () => void;
  subject?: Subject | null;
  onSubmit: (input: CreateSubjectInput) => Promise<void>;
}

export function SubjectFormModal({ open, onClose, subject, onSubmit }: Props) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState(DEFAULT_SUBJECT_ICON);
  const [color, setColor] = useState(DEFAULT_SUBJECT_COLOR);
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
    setIcon(subject?.icon ?? DEFAULT_SUBJECT_ICON);
    setColor(normalizeHexColor(subject?.color, DEFAULT_SUBJECT_COLOR));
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
      await onSubmit({ name: name.trim(), icon, color: normalizeHexColor(color), description, teacher, academicLevel, startDate, customTags });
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
        {error && <div role="alert" className="rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">{error}</div>}

        <Field label="Subject name" htmlFor="subject-name" required>
          <div className="flex items-center gap-2">
            <Input id="subject-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mathematics" aria-invalid={!name.trim() && !!error} />
            <SubjectAvatar icon={icon} color={color} size="md" />
          </div>
        </Field>

        <Field label="Icon" hint="Choose an icon that represents this subject.">
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10" role="radiogroup" aria-label="Subject icon">
            {SUBJECT_ICON_OPTIONS.map((option) => {
              const Icon = option.icon;
              const selected = icon === option.name;
              return (
                <button
                  key={option.name}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={option.label}
                  title={option.label}
                  onClick={() => setIcon(option.name)}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                    selected
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border text-text-muted hover:border-border-strong hover:bg-surface-hover hover:text-text",
                  )}
                >
                  <Icon size={16} />
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="Color" hint="Used across the sidebar, subject cards, and workspace.">
          <ColorSwatchPicker
            label="Subject color"
            value={color}
            onChange={setColor}
            options={SUBJECT_COLOR_OPTIONS}
            allowCustom
            customLabel="Custom subject color"
          />
        </Field>

        <Field label="Description" htmlFor="subject-desc">
          <Textarea id="subject-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this subject about?" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Teacher" htmlFor="subject-teacher">
            <Input id="subject-teacher" value={teacher} onChange={(e) => setTeacher(e.target.value)} />
          </Field>
          <Field label="Academic level" htmlFor="subject-level">
            <Input id="subject-level" value={academicLevel} onChange={(e) => setAcademicLevel(e.target.value)} placeholder="e.g. Grade 11 / IGCSE" />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date" htmlFor="subject-start">
            <Input id="subject-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="Custom tags" htmlFor="subject-tags" hint="Comma-separated">
            <Input id="subject-tags" value={customTags} onChange={(e) => setCustomTags(e.target.value)} placeholder="e.g. exam, weekly" />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
