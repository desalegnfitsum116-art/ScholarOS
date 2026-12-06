export const SUBJECT_TABS = [
  "Workspace",
  "Overview",
  "Notes",
  "Test Results",
  "Assignments",
  "Resources",
  "Feedback",
  "Certificates",
  "Revision",
  "Goals",
  "History",
] as const;

export type SubjectTab = (typeof SUBJECT_TABS)[number];

export const SUBJECT_TAB_QUERY_MAP: Record<string, SubjectTab> = {
  workspace: "Workspace",
  overview: "Overview",
  notes: "Notes",
  "test-results": "Test Results",
  tests: "Test Results",
  assignments: "Assignments",
  resources: "Resources",
  feedback: "Feedback",
  certificates: "Certificates",
  revision: "Revision",
  goals: "Goals",
  history: "History",
};
