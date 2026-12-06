import { useEffect, useRef, useState, type DragEvent } from "react";
import { AlertCircle, Check, Eye, LayoutGrid, Plus, RotateCcw } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { db } from "../../../lib/tauri/database";
import { subjectColorVar } from "../../../lib/subjects";
import type { Subject, WorkspaceBlock, WorkspaceBlockSize } from "../../../types/database";
import type { SubjectTab } from "../tabs";
import { AddBlockModal } from "./AddBlockModal";
import { BlockCard } from "./BlockCard";
import { BlockSettingsModal } from "./BlockSettingsModal";
import { blockConfigTitle, defaultConfigFor, isBlockType, makeLocalId, type BlockType } from "./blocks/config";
import { getBlockDefinition, isSingletonBlock } from "./blocks/registry";

interface WorkspaceCanvasProps {
  subject: Subject;
  onOpenSection: (tab: SubjectTab) => void;
}

type SaveState = "idle" | "saving" | "saved" | "error";
const SIZE_ORDER: WorkspaceBlockSize[] = ["small", "medium", "large"];

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "Something went wrong.";
}

function normalizePositions(blocks: WorkspaceBlock[]): WorkspaceBlock[] {
  return blocks.map((block, index) => block.blockPosition === index ? block : { ...block, blockPosition: index });
}

function titleFor(block: WorkspaceBlock): string {
  return blockConfigTitle(block) || getBlockDefinition(block.blockType)?.label || block.blockType;
}

function SaveStatus({ state, error, onRetry }: { state: SaveState; error: string | null; onRetry: () => void }) {
  if (state === "saving") return <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">Saving layout…</span>;
  if (state === "saved") return <span className="inline-flex items-center gap-1.5 text-xs text-success"><Check size={13} /> Layout saved</span>;
  if (state === "error") {
    return (
      <span className="inline-flex items-center gap-2 text-xs text-danger">
        <AlertCircle size={13} /> {error || "Could not save layout."}
        <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={onRetry}>Retry</Button>
      </span>
    );
  }
  return <span className="text-xs text-text-faint">Layout changes save automatically.</span>;
}

export function WorkspaceCanvas({ subject, onOpenSection }: WorkspaceCanvasProps) {
  const [layoutId, setLayoutId] = useState("");
  const [blocks, setBlocks] = useState<WorkspaceBlock[]>([]);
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
  const [settingsBlock, setSettingsBlock] = useState<WorkspaceBlock | null>(null);
  const [removeTarget, setRemoveTarget] = useState<WorkspaceBlock | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const blocksRef = useRef<WorkspaceBlock[]>([]);
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());
  const saveSeq = useRef(0);

  const replaceBlocks = (next: WorkspaceBlock[]) => {
    blocksRef.current = next;
    setBlocks(next);
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setEditing(false);
    setSaveState("idle");
    setSaveError(null);
    db.getWorkspaceLayout(subject.id)
      .then((layout) => {
        if (!active) return;
        setLayoutId(layout.id);
        replaceBlocks(layout.blocks);
      })
      .catch((error: unknown) => { if (active) setLoadError(errorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [subject.id, reloadKey]);

  const queueSave = (next: WorkspaceBlock[]) => {
    const seq = ++saveSeq.current;
    setSaveState("saving");
    setSaveError(null);
    const inputs = next.map((block) => ({
      id: block.id,
      blockType: block.blockType,
      blockSize: block.blockSize,
      isVisible: block.isVisible,
      isPinned: block.isPinned,
      configuration: block.configuration,
    }));
    saveChain.current = saveChain.current
      .catch(() => undefined)
      .then(() => db.saveWorkspaceLayout(subject.id, inputs))
      .then((saved) => {
        if (seq !== saveSeq.current) return;
        setLayoutId(saved.id);
        replaceBlocks(saved.blocks);
        setSaveState("saved");
      })
      .catch((error: unknown) => {
        if (seq !== saveSeq.current) return;
        setSaveState("error");
        setSaveError(errorMessage(error));
      });
  };

  const commit = (next: WorkspaceBlock[], message?: string) => {
    const normalized = normalizePositions(next);
    replaceBlocks(normalized);
    if (message) setAnnouncement(message);
    queueSave(normalized);
  };

  const visibleBlocks = blocks.filter((block) => block.isVisible);
  const hiddenBlocks = blocks.filter((block) => !block.isVisible);

  const moveBlock = (block: WorkspaceBlock, direction: -1 | 1) => {
    const visible = blocksRef.current.filter((item) => item.isVisible);
    const index = visible.findIndex((item) => item.id === block.id);
    const target = visible[index + direction];
    if (!target) return;
    const current = blocksRef.current;
    const from = current.findIndex((item) => item.id === block.id);
    const to = current.findIndex((item) => item.id === target.id);
    const next = [...current];
    [next[from], next[to]] = [next[to], next[from]];
    commit(next, `Moved ${titleFor(block)} ${direction < 0 ? "up" : "down"}.`);
  };

  const dropOn = (targetId: string) => {
    const draggedId = draggingId;
    setDraggingId(null);
    setDragOverId(null);
    if (!draggedId || draggedId === targetId) return;
    const current = blocksRef.current;
    const from = current.findIndex((block) => block.id === draggedId);
    const to = current.findIndex((block) => block.id === targetId);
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

  const togglePin = (block: WorkspaceBlock) => {
    const current = blocksRef.current;
    const nextPinned = !block.isPinned;
    const updated = current.map((item) => item.id === block.id ? { ...item, isPinned: nextPinned, updatedAt: new Date().toISOString() } : item);
    if (nextPinned) {
      const from = updated.findIndex((item) => item.id === block.id);
      const [pinned] = updated.splice(from, 1);
      updated.unshift(pinned);
    }
    commit(updated, nextPinned ? `Pinned ${titleFor(block)} to the top.` : `Unpinned ${titleFor(block)}.`);
  };

  const resizeBlock = (block: WorkspaceBlock) => {
    const index = SIZE_ORDER.indexOf(block.blockSize);
    const nextSize = SIZE_ORDER[(index + 1) % SIZE_ORDER.length];
    const next = blocksRef.current.map((item) => item.id === block.id ? { ...item, blockSize: nextSize, updatedAt: new Date().toISOString() } : item);
    commit(next, `${titleFor(block)} resized to ${nextSize}.`);
  };

  const setVisibility = (block: WorkspaceBlock, visible: boolean) => {
    const next = blocksRef.current.map((item) => item.id === block.id ? { ...item, isVisible: visible, updatedAt: new Date().toISOString() } : item);
    commit(next, visible ? `${titleFor(block)} shown.` : `${titleFor(block)} hidden.`);
  };

  const updateConfiguration = (blockId: string, configuration: string) => {
    const current = blocksRef.current;
    if (!current.some((block) => block.id === blockId)) return;
    const next = current.map((block) => block.id === blockId ? { ...block, configuration, updatedAt: new Date().toISOString() } : block);
    commit(next, "Block settings updated.");
  };

  const addBlock = (type: BlockType) => {
    if (isSingletonBlock(type) && blocksRef.current.some((block) => block.blockType === type)) return;
    const definition = getBlockDefinition(type);
    if (!definition) return;
    const now = new Date().toISOString();
    const block: WorkspaceBlock = {
      id: makeLocalId(),
      workspaceLayoutId: layoutId,
      blockType: type,
      blockPosition: blocksRef.current.length,
      blockSize: definition.defaultSize,
      isVisible: true,
      isPinned: false,
      configuration: JSON.stringify(defaultConfigFor(type)),
      createdAt: now,
      updatedAt: now,
    };
    setAddOpen(false);
    commit([...blocksRef.current, block], `${definition.label} added.`);
  };

  const removeBlock = () => {
    if (!removeTarget) return;
    const target = removeTarget;
    setRemoveTarget(null);
    commit(blocksRef.current.filter((block) => block.id !== target.id), `${titleFor(target)} removed from the layout.`);
  };

  const restoreDefault = async () => {
    setResetting(true);
    try {
      saveSeq.current += 1;
      await saveChain.current.catch(() => undefined);
      const restored = await db.resetWorkspaceLayout(subject.id);
      setLayoutId(restored.id);
      replaceBlocks(restored.blocks);
      setSaveState("saved");
      setSaveError(null);
      setAnnouncement("Default layout restored.");
      setResetOpen(false);
    } catch (error) {
      setSaveState("error");
      setSaveError(errorMessage(error));
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return <div className="space-y-3" aria-label="Loading workspace"><div className="h-16 animate-pulse rounded-lg bg-bg-muted" /><div className="grid gap-4 md:grid-cols-6"><div className="h-40 animate-pulse rounded-lg bg-bg-muted md:col-span-3" /><div className="h-40 animate-pulse rounded-lg bg-bg-muted md:col-span-3" /></div></div>;
  }

  if (loadError) {
    return (
      <div className="rounded-lg border border-danger/30 bg-danger-soft/40 p-4">
        <p className="text-sm text-danger">Could not load this workspace layout: {loadError}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => setReloadKey((value) => value + 1)}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4" style={subjectColorVar(subject.color)}>
      <p className="sr-only" aria-live="polite">{announcement}</p>

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-2">
          <span className="subject-tint mt-0.5 shrink-0 rounded-md border p-1.5"><LayoutGrid size={15} /></span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-text">{editing ? "Editing layout" : "Your subject workspace"}</p>
            <p className="text-xs text-text-muted">{editing ? "Drag cards by the handle or use the arrow buttons. Changes save automatically." : "Cards reference your existing records. Each subject keeps its own independent layout."}</p>
            <div className="mt-1"><SaveStatus state={saveState} error={saveError} onRetry={() => queueSave(blocksRef.current)} /></div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {editing ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}><Plus size={14} /> Add block</Button>
              <Button variant="ghost" size="sm" onClick={() => setResetOpen(true)}><RotateCcw size={14} /> Restore default</Button>
              <Button variant="primary" size="sm" onClick={() => setEditing(false)}><Check size={14} /> Done</Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}><LayoutGrid size={14} /> Edit layout</Button>
          )}
        </div>
      </div>

      {visibleBlocks.length === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          title="No visible blocks"
          description={editing ? "Add a block or show a hidden block to start building this workspace." : "Open the layout editor to add or show blocks for this subject."}
          action={editing ? <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}><Plus size={14} /> Add block</Button> : <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>Edit layout</Button>}
        />
      ) : (
        <div className="grid items-stretch gap-4 md:grid-cols-6">
          {visibleBlocks.map((block, index) => {
            const definition = getBlockDefinition(block.blockType);
            return (
              <BlockCard
                key={block.id}
                subject={subject}
                block={block}
                editing={editing}
                isFirst={index === 0}
                isLast={index === visibleBlocks.length - 1}
                dragging={draggingId === block.id}
                dragOver={dragOverId === block.id}
                onDragStart={() => { setDraggingId(block.id); setDragOverId(null); }}
                onDragEnd={() => { setDraggingId(null); setDragOverId(null); }}
                onDragOver={(event) => handleDragOver(event, block.id)}
                onDrop={() => dropOn(block.id)}
                onMoveUp={() => moveBlock(block, -1)}
                onMoveDown={() => moveBlock(block, 1)}
                onTogglePin={() => togglePin(block)}
                onResize={() => resizeBlock(block)}
                onHide={() => setVisibility(block, false)}
                onSettings={() => setSettingsBlock(block)}
                onRemove={() => setRemoveTarget(block)}
                onOpenSection={() => { if (definition?.tab) onOpenSection(definition.tab); }}
                onUpdateConfig={updateConfiguration}
              />
            );
          })}
        </div>
      )}

      {editing && hiddenBlocks.length > 0 && (
        <section className="rounded-lg border border-border bg-surface p-3">
          <h2 className="text-sm font-semibold text-text">Hidden blocks</h2>
          <p className="mt-0.5 text-xs text-text-muted">Hidden blocks keep their records and settings. Show them whenever you need them.</p>
          <ul className="mt-2 space-y-1.5">
            {hiddenBlocks.map((block) => {
              const definition = getBlockDefinition(block.blockType);
              const Icon = definition?.icon;
              return (
                <li key={block.id} className="flex items-center justify-between gap-2 rounded-md border border-border bg-bg-subtle/40 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {Icon && <Icon size={14} className="shrink-0 text-text-muted" />}
                    <span className="truncate text-sm text-text">{titleFor(block)}</span>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setVisibility(block, true)}><Eye size={14} /> Show</Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <AddBlockModal open={addOpen} existingTypes={blocks.map((block) => block.blockType)} onAdd={addBlock} onClose={() => setAddOpen(false)} />
      {settingsBlock && <BlockSettingsModal block={settingsBlock} onSave={updateConfiguration} onClose={() => setSettingsBlock(null)} />}

      <ConfirmDialog
        open={!!removeTarget}
        title="Remove block from layout?"
        description={removeTarget ? `Remove "${titleFor(removeTarget)}" from this workspace layout? Your academic records will not be deleted.${isBlockType(removeTarget.blockType) && getBlockDefinition(removeTarget.blockType)?.category === "additional" ? " Any content stored inside this custom block will be removed." : ""}` : ""}
        confirmLabel="Remove block"
        destructive
        onClose={() => setRemoveTarget(null)}
        onConfirm={removeBlock}
      />

      <ConfirmDialog
        open={resetOpen}
        title="Restore the default layout?"
        description="This replaces this subject's current block order, sizes, visibility, pins, and custom block content with the default layout. Your notes, assignments, tests, and other academic records will not be changed."
        confirmLabel="Restore default"
        destructive
        loading={resetting}
        onClose={() => setResetOpen(false)}
        onConfirm={() => void restoreDefault()}
      />
    </div>
  );
}
