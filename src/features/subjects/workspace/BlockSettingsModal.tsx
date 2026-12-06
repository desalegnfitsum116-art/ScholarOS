import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { Field } from "../../../components/ui/Field";
import { Input } from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import { Select } from "../../../components/ui/Select";
import { Textarea } from "../../../components/ui/Textarea";
import type { WorkspaceBlock } from "../../../types/database";
import {
  defaultConfigFor,
  isBlockType,
  makeLocalId,
  serializeBlockConfig,
  type BlockType,
} from "./blocks/config";

type DraftRecord = Record<string, unknown>;

interface BlockSettingsModalProps {
  block: WorkspaceBlock;
  onSave: (blockId: string, configuration: string) => void;
  onClose: () => void;
}

const COUNT_OPTIONS = [2, 3, 4, 5, 6, 8, 10, 15, 20] as const;

function asRecord(value: unknown): DraftRecord | null {
  return !!value && typeof value === "object" && !Array.isArray(value) ? value as DraftRecord : null;
}

function initialDraft(block: WorkspaceBlock): DraftRecord {
  const defaults = isBlockType(block.blockType) ? defaultConfigFor(block.blockType) as unknown as DraftRecord : {};
  try {
    const parsed = asRecord(JSON.parse(block.configuration));
    return parsed ? { ...defaults, ...parsed } : { ...defaults };
  } catch {
    return { ...defaults };
  }
}

export function BlockSettingsModal({ block, onSave, onClose }: BlockSettingsModalProps) {
  const type = isBlockType(block.blockType) ? block.blockType : null;
  const [draft, setDraft] = useState<DraftRecord>(() => initialDraft(block));

  const update = (patch: DraftRecord) => setDraft((current) => ({ ...current, ...patch }));
  const stringValue = (key: string): string => typeof draft[key] === "string" ? draft[key] as string : "";
  const numberValue = (key: string, fallback: number): number => typeof draft[key] === "number" ? draft[key] as number : fallback;
  const boolValue = (key: string, fallback: boolean): boolean => typeof draft[key] === "boolean" ? draft[key] as boolean : fallback;
  const stringArray = (key: string): string[] => Array.isArray(draft[key]) ? (draft[key] as unknown[]).filter((value): value is string => typeof value === "string") : [];
  const records = (key: string): DraftRecord[] => Array.isArray(draft[key]) ? (draft[key] as unknown[]).map(asRecord).filter((value): value is DraftRecord => value != null) : [];

  const save = () => {
    if (!type) return;
    onSave(block.id, serializeBlockConfig(type, JSON.stringify(draft)));
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Block settings"
      description="Choose what this block displays. Your academic records are never copied or duplicated."
      wide
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} disabled={!type}>Save settings</Button></>}
    >
      {!type ? (
        <p className="text-sm text-danger">This block type is not supported.</p>
      ) : (
        <div className="space-y-4">
          {renderFields(type, update, { stringValue, numberValue, boolValue, stringArray, records })}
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
  records: (key: string) => DraftRecord[];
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

function renderFields(type: BlockType, update: (patch: DraftRecord) => void, accessors: Accessors) {
  switch (type) {
    case "overview":
      return <p className="text-sm text-text-muted">The overview block does not have configurable options.</p>;

    case "notes":
      return (
        <>
          <CountField accessors={accessors} update={update} label="Notes to display" />
          <Field label="Sort order">
            <Select value={accessors.stringValue("sort") || "updated"} onChange={(event) => update({ sort: event.target.value })}>
              <option value="updated">Recently updated</option>
              <option value="created">Recently created</option>
              <option value="title">Title (A–Z)</option>
            </Select>
          </Field>
          <Toggle label="Show pinned notes only" checked={accessors.boolValue("pinnedOnly", false)} onChange={(checked) => update({ pinnedOnly: checked })} />
        </>
      );

    case "test_results":
      return (
        <>
          <CountField accessors={accessors} update={update} label="Results to display" />
          <Field label="Display order">
            <Select value={accessors.stringValue("sort") || "recent"} onChange={(event) => update({ sort: event.target.value })}>
              <option value="recent">Most recent first</option>
              <option value="oldest">Oldest first</option>
            </Select>
          </Field>
          <Toggle label="Show performance summary" checked={accessors.boolValue("showSummary", true)} onChange={(checked) => update({ showSummary: checked })} />
        </>
      );

    case "assignments":
      return (
        <>
          <Field label="Assignments to show">
            <Select value={accessors.stringValue("filter") || "upcoming"} onChange={(event) => update({ filter: event.target.value })}>
              <option value="upcoming">Upcoming only</option>
              <option value="completed">Completed only</option>
              <option value="all">All assignments</option>
            </Select>
          </Field>
          <Field label="Priority filter">
            <Select value={accessors.stringValue("priority") || "all"} onChange={(event) => update({ priority: event.target.value })}>
              <option value="all">All priorities</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
          </Field>
          <CountField accessors={accessors} update={update} label="Assignments to display" />
        </>
      );

    case "resources": {
      const categories = accessors.stringArray("categories");
      const allCategories = ["link", "pdf", "image", "document", "presentation", "note", "other"];
      return (
        <>
          <Field label="View style">
            <Select value={accessors.stringValue("view") || "list"} onChange={(event) => update({ view: event.target.value })}>
              <option value="list">List</option>
              <option value="grid">Grid</option>
            </Select>
          </Field>
          <Field label="Resource categories" hint="Leave all unchecked to show every category.">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {allCategories.map((category) => (
                <label key={category} className="flex items-center gap-2 text-sm capitalize text-text">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={categories.includes(category)}
                    onChange={(event) => update({ categories: event.target.checked ? [...categories, category] : categories.filter((value) => value !== category) })}
                  />
                  {category}
                </label>
              ))}
            </div>
          </Field>
          <CountField accessors={accessors} update={update} label="Resources to display" />
        </>
      );
    }

    case "feedback":
      return (
        <>
          <Field label="Feedback to show">
            <Select value={accessors.stringValue("filter") || "all"} onChange={(event) => update({ filter: event.target.value })}>
              <option value="all">All feedback</option>
              <option value="reviewed">Reviewed only</option>
              <option value="unreviewed">Unreviewed only</option>
            </Select>
          </Field>
          <CountField accessors={accessors} update={update} label="Feedback items to display" />
        </>
      );

    case "certificates":
      return <CountField accessors={accessors} update={update} label="Certificates to display" />;

    case "revision":
      return (
        <>
          <CountField accessors={accessors} update={update} label="Topics to display" />
          <Toggle label="Include completed topics" checked={accessors.boolValue("includeCompleted", true)} onChange={(checked) => update({ includeCompleted: checked })} />
        </>
      );

    case "goals":
      return (
        <>
          <CountField accessors={accessors} update={update} label="Goals to display" />
          <Toggle label="Include completed goals" checked={accessors.boolValue("includeCompleted", true)} onChange={(checked) => update({ includeCompleted: checked })} />
        </>
      );

    case "recent_activity":
      return <CountField accessors={accessors} update={update} label="Activity entries to display" />;

    case "pinned_notes":
      return <CountField accessors={accessors} update={update} label="Pinned notes to display" />;

    case "upcoming_deadlines":
      return (
        <>
          <Field label="Look-ahead window">
            <Select value={accessors.numberValue("daysAhead", 14)} onChange={(event) => update({ daysAhead: Number(event.target.value) })}>
              <option value={7}>Next 7 days</option>
              <option value={14}>Next 14 days</option>
              <option value={30}>Next 30 days</option>
              <option value={60}>Next 60 days</option>
              <option value={90}>Next 90 days</option>
            </Select>
          </Field>
          <Toggle label="Include overdue assignments" checked={accessors.boolValue("includeOverdue", true)} onChange={(checked) => update({ includeOverdue: checked })} />
          <CountField accessors={accessors} update={update} label="Deadlines to display" />
        </>
      );

    case "performance_summary":
      return <CountField accessors={accessors} update={update} label="Recent results in breakdown" />;

    case "custom_text":
      return (
        <>
          <Field label="Block title"><Input value={accessors.stringValue("title")} onChange={(event) => update({ title: event.target.value })} maxLength={200} /></Field>
          <Field label="Text" hint="Use this space for reminders, study context, or anything that helps this subject.">
            <Textarea className="min-h-40" value={accessors.stringValue("body")} onChange={(event) => update({ body: event.target.value })} maxLength={10_000} />
          </Field>
        </>
      );

    case "checklist": {
      const items = accessors.records("items");
      const setItems = (next: DraftRecord[]) => update({ items: next });
      return (
        <>
          <Field label="Block title"><Input value={accessors.stringValue("title")} onChange={(event) => update({ title: event.target.value })} maxLength={200} /></Field>
          <div className="space-y-2">
            <p className="text-sm font-medium text-text">Items</p>
            {items.map((item, index) => (
              <div key={typeof item.id === "string" ? item.id : index} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={item.done === true}
                  onChange={(event) => setItems(items.map((value, itemIndex) => itemIndex === index ? { ...value, done: event.target.checked } : value))}
                  aria-label={`Item ${index + 1} complete`}
                />
                <Input
                  value={typeof item.text === "string" ? item.text : ""}
                  onChange={(event) => setItems(items.map((value, itemIndex) => itemIndex === index ? { ...value, text: event.target.value } : value))}
                  placeholder={`Checklist item ${index + 1}`}
                  maxLength={500}
                />
                <Button variant="ghost" size="icon" aria-label={`Remove item ${index + 1}`} onClick={() => setItems(items.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={14} /></Button>
              </div>
            ))}
            <Button variant="secondary" size="sm" onClick={() => setItems([...items, { id: makeLocalId(), text: "", done: false }])}><Plus size={14} /> Add item</Button>
          </div>
        </>
      );
    }

    case "important_links": {
      const links = accessors.records("links");
      const setLinks = (next: DraftRecord[]) => update({ links: next });
      return (
        <>
          <Field label="Block title"><Input value={accessors.stringValue("title")} onChange={(event) => update({ title: event.target.value })} maxLength={200} /></Field>
          <div className="space-y-2">
            <p className="text-sm font-medium text-text">Links</p>
            {links.map((link, index) => (
              <div key={typeof link.id === "string" ? link.id : index} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
                <Input value={typeof link.label === "string" ? link.label : ""} onChange={(event) => setLinks(links.map((value, linkIndex) => linkIndex === index ? { ...value, label: event.target.value } : value))} placeholder="Label" maxLength={200} aria-label={`Link ${index + 1} label`} />
                <Input value={typeof link.url === "string" ? link.url : ""} onChange={(event) => setLinks(links.map((value, linkIndex) => linkIndex === index ? { ...value, url: event.target.value } : value))} placeholder="https://..." maxLength={2_000} aria-label={`Link ${index + 1} URL`} />
                <Button variant="ghost" size="icon" aria-label={`Remove link ${index + 1}`} onClick={() => setLinks(links.filter((_, linkIndex) => linkIndex !== index))}><Trash2 size={14} /></Button>
              </div>
            ))}
            <Button variant="secondary" size="sm" onClick={() => setLinks([...links, { id: makeLocalId(), label: "", url: "" }])}><Plus size={14} /> Add link</Button>
          </div>
        </>
      );
    }

    case "custom_information": {
      const fields = accessors.records("fields");
      const setFields = (next: DraftRecord[]) => update({ fields: next });
      return (
        <>
          <Field label="Block title"><Input value={accessors.stringValue("title")} onChange={(event) => update({ title: event.target.value })} maxLength={200} /></Field>
          <div className="space-y-2">
            <p className="text-sm font-medium text-text">Information fields</p>
            {fields.map((field, index) => (
              <div key={typeof field.id === "string" ? field.id : index} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
                <Input value={typeof field.label === "string" ? field.label : ""} onChange={(event) => setFields(fields.map((value, fieldIndex) => fieldIndex === index ? { ...value, label: event.target.value } : value))} placeholder="Label" maxLength={200} aria-label={`Field ${index + 1} label`} />
                <Input value={typeof field.value === "string" ? field.value : ""} onChange={(event) => setFields(fields.map((value, fieldIndex) => fieldIndex === index ? { ...value, value: event.target.value } : value))} placeholder="Value" maxLength={2_000} aria-label={`Field ${index + 1} value`} />
                <Button variant="ghost" size="icon" aria-label={`Remove field ${index + 1}`} onClick={() => setFields(fields.filter((_, fieldIndex) => fieldIndex !== index))}><Trash2 size={14} /></Button>
              </div>
            ))}
            <Button variant="secondary" size="sm" onClick={() => setFields([...fields, { id: makeLocalId(), label: "", value: "" }])}><Plus size={14} /> Add field</Button>
          </div>
        </>
      );
    }
  }
}
