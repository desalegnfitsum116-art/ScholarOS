import type { Accent } from "../types";

export const DEFAULT_ACCENT: Accent = "blue";

export interface AccentOption {
  value: Accent;
  label: string;
  color: string;
}

/** Preview colours match the light-theme primary for each accent. */
export const ACCENT_OPTIONS: AccentOption[] = [
  { value: "blue", label: "Blue", color: "#2563eb" },
  { value: "purple", label: "Purple", color: "#7c3aed" },
  { value: "emerald", label: "Emerald", color: "#047857" },
  { value: "cyan", label: "Cyan", color: "#0e7490" },
  { value: "orange", label: "Orange", color: "#bd3e0b" },
  { value: "rose", label: "Rose", color: "#be123c" },
];

export function isAccent(value: unknown): value is Accent {
  return typeof value === "string" && ACCENT_OPTIONS.some((option) => option.value === value);
}
