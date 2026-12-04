import type { HTMLAttributes } from "react";
import { cn } from "../../lib/utils";

type Tone = "default" | "primary" | "success" | "warning" | "danger";

const tones: Record<Tone, string> = {
  default: "bg-bg-muted text-text-muted",
  primary: "bg-primary-soft text-primary",
  success: "bg-emerald-500/12 text-success",
  warning: "bg-amber-500/12 text-warning",
  danger: "bg-danger-soft text-danger",
};

export function Badge({ className, tone = "default", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium", tones[tone], className)} {...props} />;
}
