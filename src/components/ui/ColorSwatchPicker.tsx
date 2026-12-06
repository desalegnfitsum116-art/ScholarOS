import { Check, Palette } from "lucide-react";
import { cn } from "../../lib/utils";
import { normalizeHexColor } from "../../lib/subjects";

export interface ColorSwatchOption {
  value: string;
  label: string;
  color?: string;
}

interface ColorSwatchPickerProps {
  value: string;
  onChange: (value: string) => void;
  options: ColorSwatchOption[];
  label?: string;
  showLabels?: boolean;
  allowCustom?: boolean;
  customLabel?: string;
  className?: string;
}

export function ColorSwatchPicker({
  value,
  onChange,
  options,
  label = "Color",
  showLabels = false,
  allowCustom = false,
  customLabel = "Custom color",
  className,
}: ColorSwatchPickerProps) {
  const normalized = normalizeHexColor(value);
  const isCustom = !options.some((option) => normalizeHexColor(option.color ?? option.value) === normalized);

  return (
    <div className={cn("flex flex-wrap gap-2", className)} role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const optionColor = normalizeHexColor(option.color ?? option.value);
        const selected = optionColor === normalized;
        return (
          <div key={option.value} className="flex flex-col items-center gap-1">
            <button
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={option.label}
              title={option.label}
              onClick={() => onChange(option.value)}
              className={cn(
                "relative flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                selected ? "border-text" : "border-transparent",
              )}
              style={{ backgroundColor: optionColor }}
            >
              {selected && <Check size={13} strokeWidth={3} className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.55)]" />}
            </button>
            {showLabels && <span className="text-[11px] text-text-muted">{option.label}</span>}
          </div>
        );
      })}

      {allowCustom && (
        <div className="flex flex-col items-center gap-1">
          <label
            title={customLabel}
            className={cn(
              "relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 focus-within:ring-offset-surface",
              isCustom ? "border-text" : "border-border-strong",
            )}
            style={{ backgroundColor: normalized }}
          >
            <Palette size={13} className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.55)]" />
            <input
              type="color"
              value={normalized}
              onChange={(event) => onChange(normalizeHexColor(event.target.value))}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              aria-label={customLabel}
            />
          </label>
          {showLabels && <span className="text-[11px] text-text-muted">Custom</span>}
        </div>
      )}
    </div>
  );
}
