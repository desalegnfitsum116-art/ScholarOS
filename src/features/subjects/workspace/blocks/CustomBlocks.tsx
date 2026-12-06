import { CheckSquare, ExternalLink, FileText, Info, Link2 } from "lucide-react";
import type { WorkspaceBlock } from "../../../../types/database";
import { parseChecklistConfig, parseCustomTextConfig, parseInfoConfig, parseLinksConfig } from "./config";
import { BlockEmpty, isSafeExternalUrl } from "./helpers";

interface CustomBlockProps {
  block: WorkspaceBlock;
  onUpdateConfig: (blockId: string, configuration: string) => void;
}

export function CustomTextBlock({ block }: CustomBlockProps) {
  const config = parseCustomTextConfig(block.configuration);
  if (!config.body.trim()) {
    return <BlockEmpty icon={FileText} title="No text yet" description="Add your text from this block's settings." compact />;
  }
  return <p className="whitespace-pre-wrap text-sm leading-relaxed text-text">{config.body}</p>;
}

export function ChecklistBlock({ block, onUpdateConfig }: CustomBlockProps) {
  const config = parseChecklistConfig(block.configuration);
  const done = config.items.filter((item) => item.done).length;

  if (config.items.length === 0) {
    return <BlockEmpty icon={CheckSquare} title="No checklist items" description="Add items from this block's settings." compact />;
  }

  const toggle = (itemId: string) => {
    const next = config.items.map((item) => item.id === itemId ? { ...item, done: !item.done } : item);
    onUpdateConfig(block.id, JSON.stringify({ ...config, items: next }));
  };

  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1 flex items-center justify-between text-xs text-text-muted"><span>{done} of {config.items.length} complete</span><span>{Math.round((done / config.items.length) * 100)}%</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-bg-muted"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(done / config.items.length) * 100}%` }} /></div>
      </div>
      <ul className="space-y-1.5">
        {config.items.map((item) => (
          <li key={item.id}>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-primary" checked={item.done} onChange={() => toggle(item.id)} />
              <span className={item.done ? "text-text-muted line-through" : "text-text"}>{item.text}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ImportantLinksBlock({ block }: CustomBlockProps) {
  const config = parseLinksConfig(block.configuration);
  if (config.links.length === 0) {
    return <BlockEmpty icon={Link2} title="No links yet" description="Add links from this block's settings." compact />;
  }

  return (
    <ul className="space-y-1.5">
      {config.links.map((link) => {
        const safe = isSafeExternalUrl(link.url);
        return (
          <li key={link.id}>
            {safe ? (
              <a href={link.url} target="_blank" rel="noreferrer" className="group flex items-center justify-between gap-2 rounded-md border border-border bg-bg-subtle/40 px-3 py-2 text-sm text-text hover:border-border-strong hover:bg-surface-hover">
                <span className="truncate">{link.label || link.url}</span>
                <ExternalLink size={14} className="shrink-0 text-text-muted group-hover:text-text" />
              </a>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-bg-subtle/40 px-3 py-2 text-sm">
                <span className="truncate text-text-muted">{link.label || link.url || "Untitled link"}</span>
                <span className="shrink-0 text-[11px] text-text-faint">Invalid URL</span>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function CustomInformationBlock({ block }: CustomBlockProps) {
  const config = parseInfoConfig(block.configuration);
  if (config.fields.length === 0) {
    return <BlockEmpty icon={Info} title="No information yet" description="Add labelled details from this block's settings." compact />;
  }

  return (
    <dl className="space-y-2">
      {config.fields.map((field) => (
        <div key={field.id} className="rounded-md border border-border bg-bg-subtle/40 px-3 py-2">
          <dt className="text-xs text-text-muted">{field.label || "Untitled"}</dt>
          <dd className="mt-0.5 whitespace-pre-wrap text-sm text-text">{field.value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
