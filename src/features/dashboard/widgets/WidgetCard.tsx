import { ChevronDown, ChevronUp, EyeOff, GripVertical, Pin, PinOff, Scaling, Settings2, Trash2 } from "lucide-react";
import type { DragEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { cn } from "../../../lib/utils";
import type { DashboardWidget } from "../../../types/database";
import { getWidgetDefinition } from "./registry";
import type { QuickActionKey } from "./config";
import { WidgetContent } from "./WidgetContent";

const SIZE_LABELS = { small: "Small", medium: "Medium", large: "Large" } as const;
const SIZE_CLASSES = { small: "md:col-span-2", medium: "md:col-span-3", large: "md:col-span-6" } as const;

interface WidgetCardProps {
  widget: DashboardWidget;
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
  onOpen: () => void;
  onQuickAction: (action: QuickActionKey) => void;
}

export function WidgetCard({
  widget, editing, isFirst, isLast, dragging, dragOver,
  onDragStart, onDragEnd, onDragOver, onDrop,
  onMoveUp, onMoveDown, onTogglePin, onResize, onHide, onSettings, onRemove, onOpen, onQuickAction,
}: WidgetCardProps) {
  const definition = getWidgetDefinition(widget.widgetType);
  const title = definition?.label || widget.widgetType;
  const Icon = definition?.icon;
  const canOpen = !!definition?.destination && !editing;

  return (
    <div
      className={cn("min-w-0", SIZE_CLASSES[widget.widgetSize] ?? SIZE_CLASSES.medium)}
      draggable={editing}
      onDragStart={(event) => {
        if (!(event.target as HTMLElement).closest("[data-dashboard-drag-handle]")) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", widget.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={(event) => { event.preventDefault(); onDrop(); }}
    >
      <div
        className={cn(
          "flex h-full flex-col rounded-lg border border-border bg-surface transition-shadow",
          widget.isPinned && "shadow-sm",
          dragOver && "ring-2 ring-primary ring-offset-2 ring-offset-bg",
          dragging && "opacity-50",
        )}
        style={widget.isPinned ? { borderTopColor: "var(--primary)", borderTopWidth: 3 } : undefined}
      >
        <div className="flex items-start justify-between gap-2 border-b border-border px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {editing && (
              <button
                type="button"
                data-dashboard-drag-handle
                className="cursor-grab rounded p-1 text-text-faint hover:bg-bg-muted hover:text-text active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label={`Drag ${title} to reorder`}
                title="Drag to reorder"
              >
                <GripVertical size={15} />
              </button>
            )}
            {Icon && <span className="shrink-0 rounded-md border border-border bg-primary-soft p-1.5 text-primary"><Icon size={14} /></span>}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate text-sm font-semibold text-text">{title}</h3>
                {widget.isPinned && <Pin size={12} className="shrink-0 text-primary" aria-label="Pinned" />}
              </div>
              {editing && <p className="text-[11px] text-text-faint">{SIZE_LABELS[widget.widgetSize] ?? "Medium"} · position {widget.widgetPosition + 1}</p>}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-0.5">
            {editing ? (
              <>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Move ${title} up`} title="Move up" disabled={isFirst} onClick={onMoveUp}><ChevronUp size={14} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Move ${title} down`} title="Move down" disabled={isLast} onClick={onMoveDown}><ChevronDown size={14} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Resize ${title}`} title={`Resize (currently ${SIZE_LABELS[widget.widgetSize] ?? "Medium"})`} onClick={onResize}><Scaling size={14} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={widget.isPinned ? `Unpin ${title}` : `Pin ${title}`} title={widget.isPinned ? "Unpin" : "Pin to top"} aria-pressed={widget.isPinned} onClick={onTogglePin}>{widget.isPinned ? <PinOff size={14} /> : <Pin size={14} />}</Button>
                {definition?.configurable && <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Configure ${title}`} title="Widget settings" onClick={onSettings}><Settings2 size={14} /></Button>}
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Hide ${title}`} title="Hide widget" onClick={onHide}><EyeOff size={14} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-danger hover:text-danger" aria-label={`Remove ${title}`} title="Remove widget" onClick={onRemove}><Trash2 size={14} /></Button>
              </>
            ) : canOpen ? (
              <Button variant="ghost" size="sm" onClick={onOpen}>Open</Button>
            ) : null}
          </div>
        </div>

        <div className="min-w-0 flex-1 p-4">
          <WidgetContent widget={widget} onQuickAction={onQuickAction} />
        </div>
      </div>
    </div>
  );
}
