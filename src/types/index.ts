export type ThemeMode = "light" | "dark" | "system";
export type Accent = "blue" | "purple" | "emerald" | "cyan" | "orange" | "rose";

export interface SubjectSummary {
  id: string;
  name: string;
  icon: string;
  color: string;
  teacher?: string;
  upcomingAssessments: number;
  recentActivity: string;
  progress?: number;
}

export interface ScheduleEntry {
  id: string;
  subjectName: string;
  subjectColor: string;
  startTime: string;
  endTime: string;
  location?: string;
  teacher?: string;
}

export interface AssignmentSummary {
  id: string;
  title: string;
  subjectName: string;
  subjectColor: string;
  dueDate: string;
  status: "not_started" | "in_progress" | "completed" | "overdue";
  priority: "low" | "medium" | "high";
}

export interface ActivityItem {
  id: string;
  title: string;
  subjectName: string;
  timestamp: string;
  type: "note" | "test" | "assignment" | "resource" | "feedback" | "certificate";
}
