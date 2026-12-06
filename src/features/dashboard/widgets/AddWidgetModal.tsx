import { Check } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Modal } from "../../../components/ui/Modal";
import { cn } from "../../../lib/utils";
import type { WidgetType } from "./config";
import { WIDGET_DEFINITIONS } from "./registry";

interface AddWidgetModalProps {
  open: boolean;
  existingTypes: string[];
  onAdd: (type: WidgetType) => void;
  onClose: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  overview: "Overview",
  academic: "Academic",
  productivity: "Productivity",
};

export function AddWidgetModal({ open, existingTypes, onAdd, onClose }: AddWidgetModalProps) {
  const existing = new Set(existingTypes);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a dashboard widget"
      description="Widgets reference your existing local records. Each widget type can be added once."
      wide
      footer={<Button variant="ghost" onClick={onClose}>Close</Button>}
    >
      {(["overview", "academic", "productivity"] as const).map((category) => {
        const definitions = WIDGET_DEFINITIONS.filter((definition) => definition.category === category);
        if (definitions.length === 0) return null;
        return (
          <section key={category} className="mb-5 last:mb-0">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-faint">{CATEGORY_LABELS[category]}</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {definitions.map((definition) => {
                const Icon = definition.icon;
                const added = existing.has(definition.type);
                return (
                  <button
                    key={definition.type}
                    type="button"
                    disabled={added}
                    onClick={() => onAdd(definition.type)}
                    className={cn(
                      "flex items-start gap-3 rounded-lg border border-border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      added ? "cursor-default opacity-60" : "hover:bg-surface-hover",
                    )}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-primary-soft text-primary"><Icon size={16} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-medium text-text">
                        {definition.label}
                        {added && <span className="inline-flex items-center gap-1 rounded-full bg-bg-muted px-1.5 py-0.5 text-[10px] text-text-muted"><Check size={10} /> Added</span>}
                      </span>
                      <span className="mt-0.5 block text-xs text-text-muted">{definition.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </Modal>
  );
}
