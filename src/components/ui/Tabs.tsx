import { cn } from "../../lib/utils";
import { normalizeHexColor } from "../../lib/subjects";

interface TabsProps<T extends string> {
  items: readonly T[];
  value: T;
  onChange: (value: T) => void;
  accentColor?: string | null;
  className?: string;
}

export function Tabs<T extends string>({ items, value, onChange, accentColor, className }: TabsProps<T>) {
  const accent = accentColor ? normalizeHexColor(accentColor) : null;

  return (
    <div role="tablist" className={cn("mb-6 flex flex-wrap gap-1 border-b border-border", className)}>
      {items.map((item) => {
        const active = value === item;
        return (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
              active ? "border-primary font-medium text-text" : "border-transparent text-text-muted hover:text-text",
            )}
            style={active && accent ? { borderColor: accent } : undefined}
          >
            {item}
          </button>
        );
      })}
    </div>
  );
}
