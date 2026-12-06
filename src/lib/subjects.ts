import type { CSSProperties } from "react";
import {
  Atom,
  AudioLines,
  Beaker,
  BookOpen,
  Briefcase,
  Calculator,
  CodeXml,
  Cpu,
  FlaskConical,
  Globe,
  GraduationCap,
  HeartPulse,
  Landmark,
  Languages,
  Leaf,
  Microscope,
  Palette,
  PencilRuler,
  Scale,
  Target,
  type LucideIcon,
} from "lucide-react";

export interface SubjectIconOption {
  name: string;
  label: string;
  icon: LucideIcon;
}

export const SUBJECT_ICON_OPTIONS: SubjectIconOption[] = [
  { name: "BookOpen", label: "General", icon: BookOpen },
  { name: "Calculator", label: "Mathematics", icon: Calculator },
  { name: "Microscope", label: "Biology", icon: Microscope },
  { name: "FlaskConical", label: "Chemistry", icon: FlaskConical },
  { name: "Atom", label: "Physics", icon: Atom },
  { name: "Landmark", label: "History", icon: Landmark },
  { name: "Languages", label: "Language", icon: Languages },
  { name: "Globe", label: "Geography", icon: Globe },
  { name: "Briefcase", label: "Business", icon: Briefcase },
  { name: "CodeXml", label: "Computing", icon: CodeXml },
  { name: "Palette", label: "Art", icon: Palette },
  { name: "AudioLines", label: "Music", icon: AudioLines },
  { name: "HeartPulse", label: "Health", icon: HeartPulse },
  { name: "Leaf", label: "Environment", icon: Leaf },
  { name: "Scale", label: "Law", icon: Scale },
  { name: "Cpu", label: "Technology", icon: Cpu },
  { name: "Beaker", label: "Science", icon: Beaker },
  { name: "PencilRuler", label: "Design", icon: PencilRuler },
  { name: "GraduationCap", label: "Education", icon: GraduationCap },
  { name: "Target", label: "Goals", icon: Target },
];

const SUBJECT_ICONS: Record<string, LucideIcon> = Object.fromEntries(
  SUBJECT_ICON_OPTIONS.map((option) => [option.name, option.icon]),
);

export const DEFAULT_SUBJECT_ICON = "BookOpen";
export const DEFAULT_SUBJECT_COLOR = "#4F46E5";

export interface SubjectColorOption {
  value: string;
  label: string;
}

export const SUBJECT_COLOR_OPTIONS: SubjectColorOption[] = [
  { value: "#4F46E5", label: "Indigo" },
  { value: "#2563EB", label: "Blue" },
  { value: "#0891B2", label: "Cyan" },
  { value: "#0F766E", label: "Teal" },
  { value: "#059669", label: "Emerald" },
  { value: "#65A30D", label: "Lime" },
  { value: "#CA8A04", label: "Gold" },
  { value: "#D97706", label: "Amber" },
  { value: "#EA580C", label: "Orange" },
  { value: "#DC2626", label: "Red" },
  { value: "#DB2777", label: "Pink" },
  { value: "#7C3AED", label: "Violet" },
  { value: "#475569", label: "Slate" },
  { value: "#78716C", label: "Stone" },
];

export function getSubjectIcon(name?: string | null): LucideIcon {
  return (name && SUBJECT_ICONS[name]) || BookOpen;
}

export function normalizeHexColor(value: string | null | undefined, fallback = DEFAULT_SUBJECT_COLOR): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  const short = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (short) {
    const [r, g, b] = short[1].split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function subjectColorVar(color?: string | null, fallback = DEFAULT_SUBJECT_COLOR): CSSProperties {
  return { "--subject-color": normalizeHexColor(color, fallback) } as CSSProperties;
}
