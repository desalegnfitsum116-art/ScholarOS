import {
  BookOpen,
  CalendarClock,
  History,
  Pin,
  Target,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { DashboardWidgetSize } from "../../../types/database";
import type { WidgetType } from "./config";

export interface WidgetDefinition {
  type: WidgetType;
  label: string;
  description: string;
  icon: LucideIcon;
  category: "overview" | "academic" | "productivity";
  defaultSize: DashboardWidgetSize;
  destination?: string;
  configurable: boolean;
}

export const WIDGET_DEFINITIONS: WidgetDefinition[] = [
  {
    type: "my_subjects",
    label: "My Subjects",
    description: "Selected or all active subjects with quick access to each workspace.",
    icon: BookOpen,
    category: "overview",
    defaultSize: "large",
    destination: "/subjects",
    configurable: true,
  },
  {
    type: "upcoming_deadlines",
    label: "Upcoming Deadlines",
    description: "Assignments and deadlines across subjects for the period you choose.",
    icon: CalendarClock,
    category: "academic",
    defaultSize: "medium",
    destination: "/assignments",
    configurable: true,
  },
  {
    type: "recent_activity",
    label: "Recent Activity",
    description: "The latest academic changes recorded on this device.",
    icon: History,
    category: "overview",
    defaultSize: "large",
    configurable: true,
  },
  {
    type: "academic_goals",
    label: "Academic Goals",
    description: "Active goals with progress and target dates across your subjects.",
    icon: Target,
    category: "academic",
    defaultSize: "medium",
    destination: "/goals",
    configurable: true,
  },
  {
    type: "pinned_notes",
    label: "Pinned Notes",
    description: "Important notes you have pinned in any subject workspace.",
    icon: Pin,
    category: "academic",
    defaultSize: "medium",
    configurable: true,
  },
  {
    type: "performance_overview",
    label: "Performance Overview",
    description: "Academic statistics, averages, and assessment summaries.",
    icon: TrendingUp,
    category: "academic",
    defaultSize: "medium",
    configurable: true,
  },
  {
    type: "quick_actions",
    label: "Quick Actions",
    description: "Shortcuts to the actions you use most often.",
    icon: Zap,
    category: "productivity",
    defaultSize: "large",
    configurable: true,
  },
];

const DEFINITION_MAP = new Map(WIDGET_DEFINITIONS.map((definition) => [definition.type, definition]));

export function getWidgetDefinition(type: string): WidgetDefinition | null {
  return DEFINITION_MAP.get(type as WidgetType) ?? null;
}
