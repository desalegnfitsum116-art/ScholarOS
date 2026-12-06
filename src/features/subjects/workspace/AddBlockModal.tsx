import { Check } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Modal } from "../../../components/ui/Modal";
import { cn } from "../../../lib/utils";
import type { BlockType } from "./blocks/config";
import { BLOCK_DEFINITIONS } from "./blocks/registry";

interface AddBlockModalProps {
  open: boolean;
  existingTypes: string[];
  onAdd: (type: BlockType) => void;
  onClose: () => void;
}

export function AddBlockModal({ open, existingTypes, onAdd, onClose }: AddBlockModalProps) {
  const counts = existingTypes.reduce<Record<string, number>>((result, type) => {
    result[type] = (result[type] ?? 0) + 1;
    return result;
  }, {});

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a workspace block"
      description="Academic blocks reference your existing records. Additional blocks store their own local content."
      wide
      footer={<Button variant="ghost" onClick={onClose}>Close</Button>}
    >
      {(["academic", "additional"] as const).map((category) => (
        <section key={category} className="mb-5 last:mb-0">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-faint">{category === "academic" ? "Academic blocks" : "Additional blocks"}</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {BLOCK_DEFINITIONS.filter((definition) => definition.category === category).map((definition) => {
              const alreadyAdded = definition.singleton && (counts[definition.type] ?? 0) > 0;
              const Icon = definition.icon;
              return (
                <button
                  key={definition.type}
                  type="button"
                  disabled={alreadyAdded}
                  onClick={() => onAdd(definition.type)}
                  className={cn(
                    "flex items-start gap-3 rounded-lg border border-border bg-surface p-3 text-left transition-colors",
                    alreadyAdded ? "cursor-not-allowed opacity-55" : "hover:border-border-strong hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  )}
                >
                  <span className="mt-0.5 rounded-md bg-bg-muted p-2 text-text-muted"><Icon size={16} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-medium text-text">{definition.label}</span>
                      {alreadyAdded && <span className="inline-flex items-center gap-1 text-[11px] text-text-faint"><Check size={11} /> Added</span>}
                    </span>
                    <span className="mt-0.5 block text-xs text-text-muted">{definition.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </Modal>
  );
}
