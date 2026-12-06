import { useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { Badge } from "./Badge";
import { Input } from "./Input";

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  id?: string;
  placeholder?: string;
}

function normalize(raw: string): string[] {
  return raw
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

/**
 * Compact tag editor: type a tag and press Enter or comma to commit it. Tags
 * are de-duplicated case-insensitively, matching the backend behaviour.
 */
export function TagInput({ value, onChange, id, placeholder = "Add a tag..." }: TagInputProps) {
  const [draft, setDraft] = useState("");

  const addTags = (candidates: string[]) => {
    const next = [...value];
    for (const candidate of candidates) {
      if (!next.some((tag) => tag.toLowerCase() === candidate.toLowerCase())) {
        next.push(candidate);
      }
    }
    onChange(next);
  };

  const commitDraft = () => {
    const candidates = normalize(draft);
    if (candidates.length > 0) addTags(candidates);
    setDraft("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commitDraft();
    } else if (event.key === "Backspace" && draft === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-border bg-surface px-2 py-1.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
      {value.map((tag) => (
        <Badge key={tag} tone="primary" className="gap-1">
          {tag}
          <button
            type="button"
            onClick={() => onChange(value.filter((item) => item !== tag))}
            className="rounded-sm text-primary/70 hover:text-primary"
            aria-label={`Remove tag ${tag}`}
          >
            <X size={11} />
          </button>
        </Badge>
      ))}
      <Input
        id={id}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={commitDraft}
        placeholder={value.length === 0 ? placeholder : ""}
        className="h-6 min-w-24 flex-1 border-0 bg-transparent px-1 shadow-none focus:ring-0"
      />
    </div>
  );
}
