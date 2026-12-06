import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { Field } from "../../../components/ui/Field";
import { Modal } from "../../../components/ui/Modal";
import { Select } from "../../../components/ui/Select";
import { useSubjectStore } from "../../../stores/subjectStore";
import type { DashboardWidget, Subject } from "../../../types/database";
import {
  ACTIVITY_CATEGORIES,
  QUICK_ACTION_KEYS,
  defaultConfigFor,
  isWidgetType,
  serializeWidgetConfig,
  type QuickActionKey,
  type WidgetType,
} from "./config";

type DraftRecord = Record<string, unknown>;

interface WidgetSettingsModalProps {
  widget: DashboardWidget;
  onSave: (widgetId: string, configuration: string) => void;
  onClose: () => void;
}

const COUNT_OPTIONS = [2, 3, 4, 5, 6, 8, 10, 15, 20] as const;

const ACTIVITY_LABELS: Record<string, string> = {
  subject: "Subjects",
  note: "Notes",
  assignment: "Assignments",
  test_result: "Test results",
  resource: "Resources",
  certificate: "Certificates",
  teacher_feedback: "Teacher feedback",
};

const QUICK_ACTION_LABELS: Record<QuickActionKey, string> = {
  add_subject: "Add subject",
  create_note: "Create note",
  add_test_result: "Add test result",
  create_assignment: "Create assignment",
  add_resource: "Add resource",
  create_goal: "Create goal",
};

function asRecord(value: unknown): DraftRecord | null {
  return !!value && typeof value === "object" && !Array.isArray(value) ? value as DraftRecord : null;
}

function initialDraft(widget: DashboardWidget): DraftRecord {
  const defaults = isWidgetType(widget.widgetType) ? defaultConfigFor(widget.widgetType) as unknown as DraftRecord : {};
  try {
    const parsed = asRecord(JSON.parse(widget.configuration));
    return parsed ? { ...defaults, ...parsed } : { ...defaults };
  } catch {
    return { ...defaults };
  }
}

export function WidgetSettingsModal({ widget, onSave, onClose }: WidgetSettingsModalProps) {
  const type = isWidgetType(widget.widgetType) ? widget.widgetType : null;
  const [draft, setDraft] = useState<DraftRecord>(() => initialDraft(widget));
  const subjects = useSubjectStore((s) => s.subjects);

  const update = (patch: DraftRecord) => setDraft((current) => ({ ...current, ...patch }));
  const stringValue = (key: string): string => typeof draft[key] === "string" ? draft[key] as string : "";
  const numberValue = (key: string, fallback: number): number => typeof draft[key] === "number" ? draft[key] as number : fallback;
  const boolValue = (key: string, fallback: boolean): boolean => typeof draft[key] === "boolean" ? draft[key] as boolean : fallback;
  const stringArray = (key: string): string[] => Array.isArray(draft[key]) ? (draft[key] as unknown[]).filter((value): value is string => typeof value === "string") : [];

  const save = () => {
    if (!type) return;
    onSave(widget.id, serializeWidgetConfig(type, JSON.stringify(draft)));
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Widget settings"
      description="Choose what this dashboard widget displays. Your academic records are never copied or duplicated."
      wide
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} disabled={!type}>Save settings</Button></>}
    >
      {!type ? (
        <p className="text-sm text-danger">This widget type is not supported.</p>
      ) : (
        <div className="space-y-4">
          {renderFields(type, update, { stringValue, numberValue, boolValue, stringArray }, subjects)}
        </div>
      )}
    </Modal>
  );
}

interface Accessors {
  stringValue: (key: string) => string;
  numberValue: (key: string, fallback: number) => number;
  boolValue: (key: string, fallback: boolean) => boolean;
  stringArray: (key: string) => string[];
}

function CountField({ accessors, update, label = "Number of items" }: { accessors: Accessors; update: (patch: DraftRecord) => void; label?: string }) {
  const count = accessors.numberValue("count", 5);
  return (
    <Field label={label}>
      <Select value={count} onChange={(event) => update({ count: Number(event.target.value) })}>
        {COUNT_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
      </Select>
    </Field>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-text">
      <input type="checkbox" className="h-4 w-4 accent-primary" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function CheckboxGrid({ values, selected, onToggle, labels }: { values: readonly string[]; selected: string[]; onToggle: (value: string) => void; labels?: Record<string, string> }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {values.map((value) => (
        <label key={value} className="flex items-center gap-2 text-sm text-text">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={selected.includes(value)}
            onChange={() => onToggle(value)}
          />
          {labels?.[value] || value.replace(/_/g, " ")}
        </label>
      ))}
    </div>
  );
}

function SubjectPicker({ subjects, selected, onChange }: { subjects: Subject[]; selected: string[]; onChange: (next: string[]) => void }) {
  if (subjects.length === 0) {
    return <p className="text-sm text-text-muted">No active subjects yet.</p>;
  }
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {subjects.map((subject) => (
        <label key={subject.id} className="flex items-center gap-2 text-sm text-text">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={selected.includes(subject.id)}
            onChange={(event) => onChange(event.target.checked ? [...selected, subject.id] : selected.filter((value) => value !== subject.id))}
          />
          <span className="truncate">{subject.name}</span>
        </label>
      ))}
    </div>
  );
}

function renderFields(type: WidgetType, update: (patch: DraftRecord) => void, accessors: Accessors, subjects: Subject[]) {
  switch (type) {
    case "my_subjects": {
      const mode = accessors.stringValue("mode") || "all";
      const selected = accessors.stringArray("subjectIds");
      return (
        <>
          <Field label="Subjects to show">
            <Select value={mode} onChange={(event) => update({ mode: event.target.value })}>
              <option value="all">All active subjects</option>
              <option value="favorites">Favorite subjects</option>
              <option value="selected">Selected subjects</option>
            </Select>
          </Field>
          {mode === "selected" && (
            <Field label="Selected subjects" hint="Leave all unchecked to show no selected subjects.">
              <SubjectPicker subjects={subjects} selected={selected} onChange={(next) => update({ subjectIds: next })} />
            </Field>
          )}
          <CountField accessors={accessors} update={update} label="Subjects to display" />
          <Toggle label="Show teacher or academic level" checked={accessors.boolValue("showDetails", true)} onChange={(checked) => update({ showDetails: checked })} />
        </>
      );
    }

    case "upcoming_deadlines":
      return (
        <>
          <Field label="Deadline window">
            <Select value={accessors.stringValue("range") || "30"} onChange={(event) => update({ range: event.target.value })}>
              <option value="7">Next seven days</option>
              <option value="30">Next thirty days</option>
              <option value="all">All upcoming deadlines</option>
            </Select>
          </Field>
          <CountField accessors={accessors} update={update} label="Deadlines to display" />
          <Toggle label="Include overdue assignments" checked={accessors.boolValue("includeOverdue", true)} onChange={(checked) => update({ includeOverdue: checked })} />
        </>
      );

    case "recent_activity":
      return (
        <>
          <CountField accessors={accessors} update={update} label="Activity records to display" />
          <Field label="Activity categories" hint="Leave all unchecked to show every category.">
            <CheckboxGrid
              values={ACTIVITY_CATEGORIES}
              selected={accessors.stringArray("categories")}
              labels={ACTIVITY_LABELS}
              onToggle={(value) => {
                const selected = accessors.stringArray("categories");
                update({ categories: selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value] });
              }}
            />
          </Field>
        </>
      );

    case "academic_goals":
      return (
        <>
          <CountField accessors={accessors} update={update} label="Goals to display" />
          <Toggle label="Include completed goals" checked={accessors.boolValue("includeCompleted", false)} onChange={(checked) => update({ includeCompleted: checked })} />
          <Field label="Subjects" hint="Leave all unchecked to include every subject.">
            <SubjectPicker subjects={subjects} selected={accessors.stringArray("subjectIds")} onChange={(next) => update({ subjectIds: next })} />
          </Field>
        </>
      );

    case "pinned_notes":
      return (
        <>
          <CountField accessors={accessors} update={update} label="Pinned notes to display" />
          <Toggle label="Show note content preview" checked={accessors.boolValue("includeContent", true)} onChange={(checked) => update({ includeContent: checked })} />
        </>
      );

    case "performance_overview":
      return (
        <>
          <Field label="Assessment period">
            <Select value={accessors.stringValue("period") || "all"} onChange={(event) => update({ period: event.target.value })}>
              <option value="all">All recorded results</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="365">Last 12 months</option>
            </Select>
          </Field>
          <Field label="Subjects" hint="Leave all unchecked to include every subject.">
            <SubjectPicker subjects={subjects} selected={accessors.stringArray("subjectIds")} onChange={(next) => update({ subjectIds: next })} />
          </Field>
          <Toggle label="Show a breakdown by subject" checked={accessors.boolValue("showBreakdown", true)} onChange={(checked) => update({ showBreakdown: checked })} />
        </>
      );

    case "quick_actions": {
      const selected = accessors.stringArray("actions");
      return (
        <Field label="Shortcuts to show" hint="Choose at least one shortcut.">
          <CheckboxGrid
            values={QUICK_ACTION_KEYS}
            selected={selected}
            labels={QUICK_ACTION_LABELS}
            onToggle={(value) => {
              if (selected.includes(value)) {
                const next = selected.filter((item) => item !== value);
                if (next.length === 0) return;
                update({ actions: next });
              } else {
                update({ actions: [...selected, value] });
              }
            }}
          />
        </Field>
      );
    }
  }
}
