import type { ReactNode } from "react";
import { cn } from "../../lib/utils";
import { getSubjectIcon, subjectColorVar } from "../../lib/subjects";

type SubjectAvatarSize = "sm" | "md" | "lg";

const avatarSizes: Record<SubjectAvatarSize, string> = {
  sm: "h-5 w-5 rounded-md",
  md: "h-9 w-9 rounded-lg",
  lg: "h-11 w-11 rounded-xl",
};

const iconSizes: Record<SubjectAvatarSize, number> = { sm: 12, md: 16, lg: 20 };

export function SubjectAvatar({
  icon,
  color,
  size = "md",
  className,
}: {
  icon?: string | null;
  color?: string | null;
  size?: SubjectAvatarSize;
  className?: string;
}) {
  const Icon = getSubjectIcon(icon);
  return (
    <span
      className={cn("subject-tint flex shrink-0 items-center justify-center border", avatarSizes[size], className)}
      style={subjectColorVar(color)}
      aria-hidden="true"
    >
      <Icon size={iconSizes[size]} />
    </span>
  );
}

export function SubjectDot({ color, className }: { color?: string | null; className?: string }) {
  return (
    <span
      className={cn("subject-dot inline-block h-2 w-2 shrink-0 rounded-full", className)}
      style={subjectColorVar(color)}
      aria-hidden="true"
    />
  );
}

export function SubjectChip({
  color,
  children,
  className,
}: {
  color?: string | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn("subject-tint inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium", className)}
      style={subjectColorVar(color)}
    >
      {children}
    </span>
  );
}
