import {
  Award,
  BookMarked,
  CalendarClock,
  CheckSquare,
  ClipboardList,
  FileText,
  FlaskConical,
  FolderOpen,
  History,
  Info,
  LayoutDashboard,
  Link2,
  MessageSquare,
  Pin,
  StickyNote,
  Target,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { WorkspaceBlockSize } from "../../../../types/database";
import type { SubjectTab } from "../../tabs";
import type { BlockType } from "./config";

export interface BlockDefinition {
  type: BlockType;
  label: string;
  description: string;
  icon: LucideIcon;
  category: "academic" | "additional";
  singleton: boolean;
  defaultSize: WorkspaceBlockSize;
  tab?: SubjectTab;
  configurable: boolean;
}

export const BLOCK_DEFINITIONS: BlockDefinition[] = [
  { type: "overview", label: "Subject Overview", description: "A quick snapshot of this subject and its record counts.", icon: LayoutDashboard, category: "academic", singleton: true, defaultSize: "large", tab: "Overview", configurable: false },
  { type: "notes", label: "Notes", description: "Recent notes from this subject, with optional pinned-only filtering.", icon: StickyNote, category: "academic", singleton: true, defaultSize: "medium", tab: "Notes", configurable: true },
  { type: "test_results", label: "Test Results", description: "Recent assessment results and an at-a-glance performance summary.", icon: FlaskConical, category: "academic", singleton: true, defaultSize: "medium", tab: "Test Results", configurable: true },
  { type: "assignments", label: "Assignments", description: "Upcoming, completed, or priority-filtered assignments.", icon: ClipboardList, category: "academic", singleton: true, defaultSize: "medium", tab: "Assignments", configurable: true },
  { type: "resources", label: "Resources", description: "Saved links and study materials in a list or grid.", icon: FolderOpen, category: "academic", singleton: true, defaultSize: "medium", tab: "Resources", configurable: true },
  { type: "feedback", label: "Teacher Feedback", description: "Recent teacher feedback and improvement suggestions.", icon: MessageSquare, category: "academic", singleton: true, defaultSize: "medium", tab: "Feedback", configurable: true },
  { type: "certificates", label: "Certificates", description: "Academic achievements recorded for this subject.", icon: Award, category: "academic", singleton: true, defaultSize: "medium", tab: "Certificates", configurable: true },
  { type: "revision", label: "Revision Materials", description: "Revision topics and their completion state.", icon: BookMarked, category: "academic", singleton: true, defaultSize: "medium", tab: "Revision", configurable: true },
  { type: "goals", label: "Academic Goals", description: "Goals and progress for this subject.", icon: Target, category: "academic", singleton: true, defaultSize: "medium", tab: "Goals", configurable: true },
  { type: "recent_activity", label: "Recent Activity", description: "The latest activity recorded in this subject.", icon: History, category: "academic", singleton: true, defaultSize: "large", tab: "History", configurable: true },
  { type: "custom_text", label: "Custom Text", description: "A free-form block for reminders, context, or study notes.", icon: FileText, category: "additional", singleton: false, defaultSize: "medium", configurable: true },
  { type: "checklist", label: "Checklist", description: "An interactive checklist for tasks that are not assignments.", icon: CheckSquare, category: "additional", singleton: false, defaultSize: "medium", configurable: true },
  { type: "important_links", label: "Important Links", description: "A curated set of links for this workspace.", icon: Link2, category: "additional", singleton: false, defaultSize: "medium", configurable: true },
  { type: "pinned_notes", label: "Pinned Notes", description: "Only the notes you have pinned for this subject.", icon: Pin, category: "additional", singleton: true, defaultSize: "medium", tab: "Notes", configurable: true },
  { type: "upcoming_deadlines", label: "Upcoming Deadlines", description: "Assignments due soon, including optional overdue items.", icon: CalendarClock, category: "additional", singleton: true, defaultSize: "medium", tab: "Assignments", configurable: true },
  { type: "performance_summary", label: "Performance Summary", description: "Average, best, and lowest assessment performance.", icon: TrendingUp, category: "additional", singleton: true, defaultSize: "medium", tab: "Test Results", configurable: true },
  { type: "custom_information", label: "Custom Information", description: "Your own labelled facts, references, or details.", icon: Info, category: "additional", singleton: false, defaultSize: "medium", configurable: true },
];

const DEFINITION_MAP = new Map(BLOCK_DEFINITIONS.map((definition) => [definition.type, definition]));

export function getBlockDefinition(type: string): BlockDefinition | null {
  return DEFINITION_MAP.get(type as BlockType) ?? null;
}

export function isSingletonBlock(type: string): boolean {
  return getBlockDefinition(type)?.singleton ?? true;
}
