import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useToastStore } from "../../stores/toastStore";
import type { ToastTone } from "../../stores/toastStore";
import { cn } from "../../lib/utils";

const toneStyles: Record<ToastTone, string> = {
  success: "border-success/40 bg-surface text-text",
  error: "border-danger/40 bg-surface text-text",
  info: "border-primary/40 bg-surface text-text",
};

const iconStyles: Record<ToastTone, string> = {
  success: "text-success",
  error: "text-danger",
  info: "text-primary",
};

const icons = { success: CheckCircle2, error: AlertCircle, info: Info } as const;

export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon = icons[toast.tone];
        return (
          <div
            key={toast.id}
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-lg border px-3.5 py-3 shadow-lg",
              toneStyles[toast.tone],
            )}
          >
            <Icon size={17} className={cn("mt-0.5 shrink-0", iconStyles[toast.tone])} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-text">{toast.title}</p>
              {toast.description && <p className="mt-0.5 text-xs text-text-muted">{toast.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="shrink-0 rounded p-0.5 text-text-faint hover:bg-bg-muted hover:text-text"
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
