import { ChevronDown, ChevronUp, GripVertical, Pin, PinOff, Scaling, Settings2, Trash2, EyeOff } from "lucide-react";
import type { DragEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { subjectColorVar } from "../../../lib/subjects";
import { cn } from "../../../lib/utils";
import type { Subject, WorkspaceBlock } from "../../../types/database";
import { blockConfigTitle } from "./blocks/config";
import { BlockContent } from "./blocks/BlockContent";
import { getBlockDefinition } from "./blocks/registry";

const SIZE_LABELS = { small: "Small", medium: "Medium", large: "Large" } as const;
const SIZE_CLASSES = { small: "md:col-span-2", medium: "md:col-span-3", large: "md:col-span-6" } as const;

interface BlockCardProps {
  subject: Subject;
  block: WorkspaceBlock;
  editing: boolean;
  isFirst: boolean;
  isLast: boolean;
  dragging: boolean;
  dragOver: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragOver: (event: DragEvent<HTMLDivElement>) => void;
  onDrop: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onTogglePin: () => void;
  onResize: () => void;
  onHide: () => void;
  onSettings: () => void;
  onRemove: () => void;
  onOpenSection: () => void;
  onUpdateConfig: (blockId: string, configuration: string) => void;
}

export function BlockCard({
  subject, block, editing, isFirst, isLast, dragging, dragOver,
  onDragStart, onDragEnd, onDragOver, onDrop,
  onMoveUp, onMoveDown, onTogglePin, onResize, onHide, onSettings, onRemove, onOpenSection, onUpdateConfig,
}: BlockCardProps) {
  const definition = getBlockDefinition(block.blockType);
  const title = blockConfigTitle(block) || definition?.label || block.blockType;
  const Icon = definition?.icon;
  const canOpen = !!definition?.tab && !editing;

  return (
    <div
      className={cn("min-w-0", SIZE_CLASSES[block.blockSize] ?? SIZE_CLASSES.medium)}
      draggable={editing}
      onDragStart={(event) => {
        if (!(event.target as HTMLElement).closest("[data-workspace-drag-handle]")) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", block.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={(event) => { event.preventDefault(); onDrop(); }}
    >
      <div
        className={cn(
          "flex h-full flex-col rounded-lg border border-border bg-surface transition-shadow",
          block.isPinned && "shadow-sm",
          dragOver && "ring-2 ring-primary ring-offset-2 ring-offset-bg",
          dragging && "opacity-50",
        )}
        style={block.isPinned ? { borderTopColor: "var(--subject-color)", borderTopWidth: 3, ...subjectColorVar(subject.color) } : subjectColorVar(subject.color)}
      >
        <div className="flex items-start justify-between gap-2 border-b border-border px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {editing && (
              <button
                type="button"
                data-workspace-drag-handle
                className="cursor-grab rounded p-1 text-text-faint hover:bg-bg-muted hover:text-text active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label={`Drag ${title} to reorder`}
                title="Drag to reorder"
              >
                <GripVertical size={15} />
              </button>
            )}
            {Icon && <span className="subject-tint shrink-0 rounded-md border p-1.5"><Icon size={14} /></span>}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate text-sm font-semibold text-text">{title}</h3>
                {block.isPinned && <Pin size={12} className="shrink-0 text-primary" aria-label="Pinned" />}
              </div>
              {editing && <p className="text-[11px] text-text-faint">{SIZE_LABELS[block.blockSize] ?? "Medium"} · position {block.blockPosition + 1}</p>}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-0.5">
            {editing ? (
              <>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Move ${title} up`} title="Move up" disabled={isFirst} onClick={onMoveUp}><ChevronUp size={14} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Move ${title} down`} title="Move down" disabled={isLast} onClick={onMoveDown}><ChevronDown size={14} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Resize ${title}`} title={`Resize (currently ${SIZE_LABELS[block.blockSize] ?? "Medium"})`} onClick={onResize}><Scaling size={14} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={block.isPinned ? `Unpin ${title}` : `Pin ${title}`} title={block.isPinned ? "Unpin" : "Pin to top"} aria-pressed={block.isPinned} onClick={onTogglePin}>{block.isPinned ? <PinOff size={14} /> : <Pin size={14} />}</Button>
                {definition?.configurable && <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Configure ${title}`} title="Block settings" onClick={onSettings}><Settings2 size={14} /></Button>}
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Hide ${title}`} title="Hide block" onClick={onHide}><EyeOff size={14} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-danger hover:text-danger" aria-label={`Remove ${title}`} title="Remove block" onClick={onRemove}><Trash2 size={14} /></Button>
              </>
            ) : canOpen ? (
              <Button variant="ghost" size="sm" onClick={onOpenSection}>Open</Button>
            ) : null}
          </div>
        </div>

        <div className="min-w-0 flex-1 p-4">
          <BlockContent subject={subject} block={block} onUpdateConfig={onUpdateConfig} />
        </div>
      </div>
    </div>
  );
}
