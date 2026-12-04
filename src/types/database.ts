export interface Subject {
  id: string;
  name: string;
  icon: string;
  color: string;
  description?: string | null;
  teacher?: string | null;
  academicLevel?: string | null;
  startDate?: string | null;
  status: "active" | "archived";
  customTags?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSubjectInput {
  name: string;
  icon?: string;
  color?: string;
  description?: string;
  teacher?: string;
  academicLevel?: string;
  startDate?: string;
  customTags?: string;
}

export interface UpdateSubjectInput extends CreateSubjectInput {
  id: string;
  status?: "active" | "archived";
}

export interface DbInfo {
  dbPath: string;
  attachmentsDir: string;
  dbSizeBytes: number;
  subjectCount: number;
  noteCount: number;
  assignmentCount: number;
  attachmentCount: number;
}

export interface SettingEntry {
  key: string;
  value: string;
  updated_at: string;
}
