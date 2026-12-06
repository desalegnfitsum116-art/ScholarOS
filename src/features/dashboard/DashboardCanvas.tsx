import { useEffect, useRef, useState, type DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Check, Eye, LayoutDashboard, LayoutGrid, Plus, RotateCcw } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { ConfirmDialog } from "../../components/feedback/ConfirmDialog";
import { db } from "../../lib/tauri/database";
import type { DashboardWidget, DashboardWidgetSize } from "../../types/database";
import type { QuickActionKey, WidgetType } from "./widgets/config";
import { defaultConfigFor, makeLocalId } from "./widgets/config";
import { AddWidgetModal } from "./widgets/AddWidgetModal";
import { getWidgetDefinition } from "./widgets/registry";
import { WidgetCard } from "./widgets/WidgetCard";
import { WidgetSettingsModal } from "./widgets/WidgetSettingsModal";

interface DashboardCanvasProps {
  onQuickAction: (action: QuickActionKey) => void;
}

type SaveState = "idle" | "saving" | "saved" | "error";
const SIZE_ORDER: DashboardWidgetSize[] = ["small", "medium", "large"];

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong.";
}

function normalizePositions(widgets: DashboardWidget[]): DashboardWidget[] {
  return widgets.map((widget, index) => widget.widgetPosition === index ? widget : { ...widget, widgetPosition: index });
}

function titleFor(widget: DashboardWidget): string {
  return getWidgetDefinition(widget.widgetType)?.label || widget.widgetType;
}

function SaveStatus({ state, error, onRetry }: { state: SaveState; error: string | null; onRetry: () => void }) {
  if (state === "saving") return <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">Saving dashboard…</span>;
  if (state === "saved") return <span className="inline-flex items-center gap-1.5 text-xs text-success"><Check size={13} /> Dashboard saved</span>;
  if (state === "error") {
    return (
      <span className="inline-flex items-center gap-2 text-xs text-danger">
        <AlertCircle size={13} /> {error || "Could not save dashboard."}
        <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={onRetry}>Retry</Button>
      </span>
    );
  }
  return <span className="text-xs text-text-faint">Layout changes save automatically on this device.</span>;
}

export function DashboardCanvas({ onQuickAction }: DashboardCanvasProps) {
  const navigate = useNavigate();
  const [layoutId, setLayoutId] = useState("");
  const [widgets, setWidgets] = useState<DashboardWidget[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [settingsWidget, setSettingsWidget] = useState<DashboardWidget | null>(null);
  const [removeTarget, setRemoveTarget] = useState<DashboardWidget | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const widgetsRef = useRef<DashboardWidget[]>([]);
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());
  const saveSeq = useRef(0);

  const replaceWidgets = (next: DashboardWidget[]) => {
    widgetsRef.current = next;
    setWidgets(next);
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setEditing(false);
    setSaveState("idle");
    setSaveError(null);
    db.getDashboardLayout()
      .then((layout) => {
        if (!active) return;
        setLayoutId(layout.id);
        replaceWidgets(layout.widgets);
      })
      .catch((error: unknown) => { if (active) setLoadError(errorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadKey]);

  const queueSave = (next: DashboardWidget[]) => {
    const seq = ++saveSeq.current;
    setSaveState("saving");
    setSaveError(null);
    const inputs = next.map((widget) => ({
      id: widget.id,
      widgetType: widget.widgetType,
      widgetSize: widget.widgetSize,
      isVisible: widget.isVisible,
      isPinned: widget.isPinned,
      configuration: widget.configuration,
    }));
    saveChain.current = saveChain.current
      .catch(() => undefined)
      .then(() => db.saveDashboardLayout(inputs))
      .then((saved) => {
        if (seq !== saveSeq.current) return;
        setLayoutId(saved.id);
        replaceWidgets(saved.widgets);
        setSaveState("saved");
      })
      .catch((error: unknown) => {
        if (seq !== saveSeq.current) return;
        setSaveState("error");
        setSaveError(errorMessage(error));
      });
  };

  const commit = (next: DashboardWidget[], message?: string) => {
    const normalized = normalizePositions(next);
    replaceWidgets(normalized);
    if (message) setAnnouncement(message);
    queueSave(normalized);
  };

  const visibleWidgets = widgets.filter((widget) => widget.isVisible);
  const hiddenWidgets = widgets.filter((widget) => !widget.isVisible);

  const moveWidget = (widget: DashboardWidget, direction: -1 | 1) => {
    const visible = widgetsRef.current.filter((item) => item.isVisible);
    const index = visible.findIndex((item) => item.id === widget.id);
    const target = visible[index + direction];
    if (!target) return;
    const current = widgetsRef.current;
    const from = current.findIndex((item) => item.id === widget.id);
    const to = current.findIndex((item) => item.id === target.id);
    const next = [...current];
    [next[from], next[to]] = [next[to], next[from]];
    commit(next, `Moved ${titleFor(widget)} ${direction < 0 ? "up" : "down"}.`);
  };

  const dropOn = (targetId: string) => {
    const draggedId = draggingId;
    setDraggingId(null);
    setDragOverId(null);
    if (!draggedId || draggedId === targetId) return;
    const current = widgetsRef.current;
    const from = current.findIndex((widget) => widget.id === draggedId);
    const to = current.findIndex((widget) => widget.id === targetId);
    if (from < 0 || to < 0) return;
    const next = [...current];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    commit(next, `Moved ${titleFor(moved)}.`);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>, targetId: string) => {
    if (!draggingId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (draggingId !== targetId) setDragOverId(targetId);
  };

  const togglePin = (widget: DashboardWidget) => {
    const current = widgetsRef.current;
    const nextPinned = !widget.isPinned;
    const updated = current.map((item) => item.id === widget.id ? { ...item, isPinned: nextPinned, updatedAt: new Date().toISOString() } : item);
    if (nextPinned) {
      const from = updated.findIndex((item) => item.id === widget.id);
      const [pinned] = updated.splice(from, 1);
      updated.unshift(pinned);
    }
    commit(updated, nextPinned ? `Pinned ${titleFor(widget)} to the top.` : `Unpinned ${titleFor(widget)}.`);
  };

  const resizeWidget = (widget: DashboardWidget) => {
    const index = SIZE_ORDER.indexOf(widget.widgetSize);
    const nextSize = SIZE_ORDER[(index + 1) % SIZE_ORDER.length];
    const next = widgetsRef.current.map((item) => item.id === widget.id ? { ...item, widgetSize: nextSize, updatedAt: new Date().toISOString() } : item);
    commit(next, `${titleFor(widget)} resized to ${nextSize}.`);
  };

  const setVisibility = (widget: DashboardWidget, visible: boolean) => {
    const next = widgetsRef.current.map((item) => item.id === widget.id ? { ...item, isVisible: visible, updatedAt: new Date().toISOString() } : item);
    commit(next, visible ? `${titleFor(widget)} shown.` : `${titleFor(widget)} hidden.`);
  };

  const updateConfiguration = (widgetId: string, configuration: string) => {
    const current = widgetsRef.current;
    if (!current.some((widget) => widget.id === widgetId)) return;
    const next = current.map((widget) => widget.id === widgetId ? { ...widget, configuration, updatedAt: new Date().toISOString() } : widget);
    commit(next, "Widget settings updated.");
  };

  const addWidget = (type: WidgetType) => {
    if (widgetsRef.current.some((widget) => widget.widgetType === type)) return;
    const definition = getWidgetDefinition(type);
    if (!definition) return;
    const now = new Date().toISOString();
    const widget: DashboardWidget = {
      id: makeLocalId(),
      dashboardLayoutId: layoutId,
      widgetType: type,
      widgetPosition: widgetsRef.current.length,
      widgetSize: definition.defaultSize,
      isVisible: true,
      isPinned: false,
      configuration: JSON.stringify(defaultConfigFor(type)),
      createdAt: now,
      updatedAt: now,
    };
    setAddOpen(false);
    commit([...widgetsRef.current, widget], `${definition.label} added.`);
  };

  const removeWidget = () => {
    if (!removeTarget) return;
    const target = removeTarget;
    setRemoveTarget(null);
    commit(widgetsRef.current.filter((widget) => widget.id !== target.id), `${titleFor(target)} removed from the dashboard.`);
  };

  const restoreDefault = async () => {
    setResetting(true);
    try {
      saveSeq.current += 1;
      await saveChain.current.catch(() => undefined);
      const restored = await db.resetDashboardLayout();
      setLayoutId(restored.id);
      replaceWidgets(restored.widgets);
      setSaveState("saved");
      setSaveError(null);
      setAnnouncement("Default dashboard restored.");
      setResetOpen(false);
    } catch (error) {
      setSaveState("error");
      setSaveError(errorMessage(error));
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3" aria-label="Loading dashboard">
        <div className="h-14 animate-pulse rounded-lg bg-bg-muted" />
        <div className="grid gap-4 md:grid-cols-6">
          <div className="h-48 animate-pulse rounded-lg bg-bg-muted md:col-span-3" />
          <div className="h-48 animate-pulse rounded-lg bg-bg-muted md:col-span-3" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-lg border border-danger/30 bg-danger-soft/40 p-4">
        <p className="text-sm text-danger">Could not load your dashboard layout: {loadError}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => setReloadKey((value) => value + 1)}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      <p className="sr-only" aria-live="polite">{announcement}</p>

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-2">
          <span className="mt-0.5 shrink-0 rounded-md border border-border bg-primary-soft p-1.5 text-primary"><LayoutDashboard size={15} /></span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-text">{editing ? "Editing dashboard" : "Your dashboard"}</p>
            <p className="text-xs text-text-muted">{editing ? "Drag widgets by the handle or use the arrow buttons. Changes save automatically." : "Arrange the widgets that matter to you. Subject workspace layouts are managed separately."}</p>
            <div className="mt-1"><SaveStatus state={saveState} error={saveError} onRetry={() => queueSave(widgetsRef.current)} /></div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {editing ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}><Plus size={14} /> Add widget</Button>
              <Button variant="ghost" size="sm" onClick={() => setResetOpen(true)}><RotateCcw size={14} /> Restore default</Button>
              <Button variant="primary" size="sm" onClick={() => setEditing(false)}><Check size={14} /> Done</Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}><LayoutGrid size={14} /> Customize dashboard</Button>
          )}
        </div>
      </div>

      {visibleWidgets.length === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          title="No visible widgets"
          description={editing ? "Add a widget or show a hidden widget to start building your dashboard." : "Open the dashboard editor to add or show widgets."}
          action={editing ? <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}><Plus size={14} /> Add widget</Button> : <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>Customize dashboard</Button>}
        />
      ) : (
        <div className="grid items-stretch gap-4 md:grid-cols-6">
          {visibleWidgets.map((widget, index) => (
            <WidgetCard
              key={widget.id}
              widget={widget}
              editing={editing}
              isFirst={index === 0}
              isLast={index === visibleWidgets.length - 1}
              dragging={draggingId === widget.id}
              dragOver={dragOverId === widget.id}
              onDragStart={() => { setDraggingId(widget.id); setDragOverId(null); }}
              onDragEnd={() => { setDraggingId(null); setDragOverId(null); }}
              onDragOver={(event) => handleDragOver(event, widget.id)}
              onDrop={() => dropOn(widget.id)}
              onMoveUp={() => moveWidget(widget, -1)}
              onMoveDown={() => moveWidget(widget, 1)}
              onTogglePin={() => togglePin(widget)}
              onResize={() => resizeWidget(widget)}
              onHide={() => setVisibility(widget, false)}
              onSettings={() => setSettingsWidget(widget)}
              onRemove={() => setRemoveTarget(widget)}
              onOpen={() => { const destination = getWidgetDefinition(widget.widgetType)?.destination; if (destination) navigate(destination); }}
              onQuickAction={onQuickAction}
            />
          ))}
        </div>
      )}

      {editing && hiddenWidgets.length > 0 && (
        <section className="rounded-lg border border-border bg-surface p-3">
          <h2 className="text-sm font-semibold text-text">Hidden widgets</h2>
          <p className="mt-0.5 text-xs text-text-muted">Hidden widgets keep their settings. Show them whenever you need them.</p>
          <ul className="mt-2 space-y-1.5">
            {hiddenWidgets.map((widget) => {
              const definition = getWidgetDefinition(widget.widgetType);
              const Icon = definition?.icon;
              return (
                <li key={widget.id} className="flex items-center justify-between gap-2 rounded-md border border-border bg-bg-subtle/40 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {Icon && <Icon size={14} className="shrink-0 text-text-muted" />}
                    <span className="truncate text-sm text-text">{titleFor(widget)}</span>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setVisibility(widget, true)}><Eye size={14} /> Show</Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <AddWidgetModal open={addOpen} existingTypes={widgets.map((widget) => widget.widgetType)} onAdd={addWidget} onClose={() => setAddOpen(false)} />
      {settingsWidget && <WidgetSettingsModal widget={settingsWidget} onSave={updateConfiguration} onClose={() => setSettingsWidget(null)} />}

      <ConfirmDialog
        open={!!removeTarget}
        title="Remove widget from dashboard?"
        description={removeTarget ? `Remove "${titleFor(removeTarget)}" from your dashboard layout? Your academic records and subject workspaces will not be changed.` : ""}
        confirmLabel="Remove widget"
        destructive
        onClose={() => setRemoveTarget(null)}
        onConfirm={removeWidget}
      />

      <ConfirmDialog
        open={resetOpen}
        title="Restore the default dashboard?"
        description="This replaces your dashboard's current widget order, sizes, visibility, pins, and widget settings with the default layout. Your subjects, notes, assignments, tests, and other academic records will not be changed. Subject workspace layouts are managed separately."
        confirmLabel="Restore default"
        destructive
        loading={resetting}
        onClose={() => setResetOpen(false)}
        onConfirm={() => void restoreDefault()}
      />
    </div>
  );
}
