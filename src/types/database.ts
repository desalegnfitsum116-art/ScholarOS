export interface Subject {
  id: string; name: string; icon: string; color: string;
  description?: string | null; teacher?: string | null; academicLevel?: string | null;
  startDate?: string | null; status: "active" | "archived"; customTags?: string | null;
  createdAt: string; updatedAt: string;
}
export interface CreateSubjectInput { name: string; icon?: string; color?: string; description?: string; teacher?: string; academicLevel?: string; startDate?: string; customTags?: string; }
export interface UpdateSubjectInput extends CreateSubjectInput { id: string; status?: "active" | "archived"; }
export interface DbInfo { dbPath: string; attachmentsDir: string; dbSizeBytes: number; subjectCount: number; noteCount: number; assignmentCount: number; attachmentCount: number; }
export interface SettingEntry { key: string; value: string; updated_at: string; }

export interface Note { id: string; subjectId: string; folderId?: string | null; title: string; content: string; isPinned: boolean; createdAt: string; updatedAt: string; }
export interface NoteInput { id?: string; subjectId: string; folderId?: string; title: string; content?: string; isPinned?: boolean; }

export interface Assignment { id: string; subjectId: string; title: string; description?: string | null; dateAssigned?: string | null; dueDate?: string | null; status: "not_started" | "in_progress" | "completed"; priority: "low" | "medium" | "high"; notes?: string | null; createdAt: string; updatedAt: string; }
export interface AssignmentInput { id?: string; subjectId: string; title: string; description?: string; dateAssigned?: string; dueDate?: string; status?: Assignment["status"]; priority?: Assignment["priority"]; notes?: string; }

export interface TestResult { id: string; subjectId: string; name: string; testDate?: string | null; score?: number | null; maxScore?: number | null; percentage?: number | null; grade?: string | null; assessmentType?: string | null; teacherComments?: string | null; personalReflection?: string | null; createdAt: string; updatedAt: string; }
export interface TestResultInput { id?: string; subjectId: string; name: string; testDate?: string; score?: number; maxScore?: number; grade?: string; assessmentType?: string; teacherComments?: string; personalReflection?: string; }

export interface Resource { id: string; subjectId: string; title: string; description?: string | null; resourceType: string; url?: string | null; personalComments?: string | null; createdAt: string; updatedAt: string; }
export interface ResourceInput { id?: string; subjectId: string; title: string; description?: string; resourceType?: string; url?: string; personalComments?: string; }

export interface TeacherFeedback { id: string; subjectId: string; teacherName?: string | null; dateReceived?: string | null; title: string; content: string; relatedAssignmentId?: string | null; relatedTestId?: string | null; improvementSuggestions?: string | null; personalResponse?: string | null; reviewed: boolean; createdAt: string; updatedAt: string; }
export interface TeacherFeedbackInput { id?: string; subjectId: string; teacherName?: string; dateReceived?: string; title: string; content?: string; relatedAssignmentId?: string; relatedTestId?: string; improvementSuggestions?: string; personalResponse?: string; reviewed?: boolean; }

export interface Certificate { id: string; subjectId?: string | null; title: string; issuingOrganization?: string | null; dateReceived?: string | null; description?: string | null; achievementCategory?: string | null; createdAt: string; updatedAt: string; }
export interface CertificateInput { id?: string; subjectId?: string; title: string; issuingOrganization?: string; dateReceived?: string; description?: string; achievementCategory?: string; }

export interface RevisionTopic { id: string; subjectId: string; title: string; description?: string | null; completed: boolean; createdAt: string; updatedAt: string; }
export interface RevisionTopicInput { id?: string; subjectId: string; title: string; description?: string; completed?: boolean; }

export interface AcademicGoal { id: string; subjectId: string; title: string; description?: string | null; targetDate?: string | null; completed: boolean; progress?: number | null; createdAt: string; updatedAt: string; }
export interface AcademicGoalInput { id?: string; subjectId: string; title: string; description?: string; targetDate?: string; completed?: boolean; progress?: number; }

export interface ActivityLog { id: string; subjectId?: string | null; entityType: string; entityId?: string | null; action: string; title: string; details?: string | null; createdAt: string; }

export interface TimetableEntry { id: string; subjectId: string; className?: string | null; teacher?: string | null; dayOfWeek: number; startTime: string; endTime: string; location?: string | null; notes?: string | null; createdAt: string; updatedAt: string; }
export interface TimetableEntryInput { id?: string; subjectId: string; className?: string; teacher?: string; dayOfWeek: number; startTime: string; endTime: string; location?: string; notes?: string; }

export interface CalendarEvent { id: string; subjectId?: string | null; title: string; description?: string | null; eventType: string; startAt: string; endAt?: string | null; allDay: boolean; sourceType?: string | null; sourceId?: string | null; createdAt: string; updatedAt: string; }
export interface CalendarEventInput { id?: string; subjectId?: string; title: string; description?: string; eventType?: string; startAt: string; endAt?: string; allDay?: boolean; sourceType?: string; sourceId?: string; }

export interface Attachment { id: string; entityType: string; entityId: string; originalName: string; storedName: string; relativePath: string; mimeType?: string | null; sizeBytes?: number | null; createdAt: string; }
export interface AttachmentData { mimeType: string; dataBase64: string; originalName: string; }

export interface IntegrityReport {
  ok: boolean;
  integrityCheck: string;
  foreignKeyViolations: number;
  missingAttachmentFiles: string[];
  orphanAttachments: string[];
}
