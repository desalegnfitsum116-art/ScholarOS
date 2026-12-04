import type { ActivityItem, AssignmentSummary, ScheduleEntry, SubjectSummary } from "../types";

/**
 * TEMPORARY DEMO DATA
 * This file contains static placeholder content for Phase 1 UI development only.
 * It is NOT persisted user data and must be replaced by SQLite-backed data in later phases.
 */
export const DEMO_SUBJECTS: SubjectSummary[] = [
  { id: "demo-math", name: "Mathematics", icon: "Calculator", color: "#4F46E5", teacher: "Ms. Patel", upcomingAssessments: 1, recentActivity: "Test result added", progress: 72 },
  { id: "demo-bio", name: "Biology", icon: "Microscope", color: "#059669", teacher: "Dr. Nguyen", upcomingAssessments: 0, recentActivity: "Notes updated", progress: 64 },
  { id: "demo-hist", name: "History", icon: "Landmark", color: "#D97706", teacher: "Mr. Adams", upcomingAssessments: 1, recentActivity: "Assignment due soon", progress: 58 },
  { id: "demo-lit", name: "Literature", icon: "BookOpen", color: "#DC2626", teacher: "Ms. Rivera", upcomingAssessments: 0, recentActivity: "Feedback reviewed", progress: 81 },
];

export const DEMO_TODAY_SCHEDULE: ScheduleEntry[] = [
  { id: "sch-1", subjectName: "Mathematics", subjectColor: "#4F46E5", startTime: "08:30", endTime: "09:20", location: "Room 204", teacher: "Ms. Patel" },
  { id: "sch-2", subjectName: "Biology", subjectColor: "#059669", startTime: "10:00", endTime: "10:50", location: "Lab 2", teacher: "Dr. Nguyen" },
  { id: "sch-3", subjectName: "Literature", subjectColor: "#DC2626", startTime: "13:15", endTime: "14:05", location: "Room 118", teacher: "Ms. Rivera" },
];

export const DEMO_ASSIGNMENTS: AssignmentSummary[] = [
  { id: "asg-1", title: "Algebra problem set", subjectName: "Mathematics", subjectColor: "#4F46E5", dueDate: "2026-12-06", status: "in_progress", priority: "high" },
  { id: "asg-2", title: "Cell structure lab report", subjectName: "Biology", subjectColor: "#059669", dueDate: "2026-12-08", status: "not_started", priority: "medium" },
  { id: "asg-3", title: "WWII source analysis", subjectName: "History", subjectColor: "#D97706", dueDate: "2026-12-03", status: "overdue", priority: "high" },
  { id: "asg-4", title: "Poetry reflection", subjectName: "Literature", subjectColor: "#DC2626", dueDate: "2026-12-10", status: "completed", priority: "low" },
];

export const DEMO_ACTIVITY: ActivityItem[] = [
  { id: "act-1", title: "Added test result: Quadratics Quiz", subjectName: "Mathematics", timestamp: "Today, 09:45", type: "test" },
  { id: "act-2", title: "Updated note: Cell Membranes", subjectName: "Biology", timestamp: "Today, 08:20", type: "note" },
  { id: "act-3", title: "Imported resource: Primary Sources PDF", subjectName: "History", timestamp: "Yesterday", type: "resource" },
  { id: "act-4", title: "Reviewed teacher feedback", subjectName: "Literature", timestamp: "Yesterday", type: "feedback" },
];
