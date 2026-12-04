import { invoke } from "@tauri-apps/api/core";
import type {
  AcademicGoal, AcademicGoalInput, ActivityLog, Assignment, AssignmentInput, Certificate, CertificateInput,
  CreateSubjectInput, DbInfo, Note, NoteInput, Resource, ResourceInput, RevisionTopic, RevisionTopicInput,
  SettingEntry, Subject, TeacherFeedback, TeacherFeedbackInput, TestResult, TestResultInput, UpdateSubjectInput,
} from "../../types/database";

export const db = {
  getInfo: () => invoke<DbInfo>("get_db_info"),
  listSubjects: (includeArchived = false) => invoke<Subject[]>("list_subjects", { includeArchived }),
  getSubject: (id: string) => invoke<Subject | null>("get_subject", { id }),
  createSubject: (input: CreateSubjectInput) => invoke<Subject>("create_subject", { input }),
  updateSubject: (input: UpdateSubjectInput) => invoke<Subject>("update_subject", { input }),
  deleteSubject: (id: string) => invoke<void>("delete_subject", { id }),
  getSetting: (key: string) => invoke<string | null>("get_setting", { key }),
  setSetting: (key: string, value: string) => invoke<void>("set_setting", { key, value }),
  listSettings: () => invoke<SettingEntry[]>("list_settings"),

  listNotes: (subjectId: string) => invoke<Note[]>("list_notes", { subjectId }),
  saveNote: (input: NoteInput) => invoke<Note>("save_note", { input }),
  deleteNote: (id: string) => invoke<void>("delete_note", { id }),

  listAssignments: (subjectId: string) => invoke<Assignment[]>("list_assignments", { subjectId }),
  listAllAssignments: () => invoke<Assignment[]>("list_all_assignments"),
  saveAssignment: (input: AssignmentInput) => invoke<Assignment>("save_assignment", { input }),
  deleteAssignment: (id: string) => invoke<void>("delete_assignment", { id }),

  listTestResults: (subjectId: string) => invoke<TestResult[]>("list_test_results", { subjectId }),
  listAllTestResults: () => invoke<TestResult[]>("list_all_test_results"),
  saveTestResult: (input: TestResultInput) => invoke<TestResult>("save_test_result", { input }),
  deleteTestResult: (id: string) => invoke<void>("delete_test_result", { id }),

  listResources: (subjectId: string) => invoke<Resource[]>("list_resources", { subjectId }),
  listAllResources: () => invoke<Resource[]>("list_all_resources"),
  saveResource: (input: ResourceInput) => invoke<Resource>("save_resource", { input }),
  deleteResource: (id: string) => invoke<void>("delete_resource", { id }),

  listTeacherFeedback: (subjectId: string) => invoke<TeacherFeedback[]>("list_teacher_feedback", { subjectId }),
  saveTeacherFeedback: (input: TeacherFeedbackInput) => invoke<TeacherFeedback>("save_teacher_feedback", { input }),
  deleteTeacherFeedback: (id: string) => invoke<void>("delete_teacher_feedback", { id }),

  listCertificates: (subjectId: string) => invoke<Certificate[]>("list_certificates", { subjectId }),
  listAllCertificates: () => invoke<Certificate[]>("list_all_certificates"),
  saveCertificate: (input: CertificateInput) => invoke<Certificate>("save_certificate", { input }),
  deleteCertificate: (id: string) => invoke<void>("delete_certificate", { id }),

  listRevisionTopics: (subjectId: string) => invoke<RevisionTopic[]>("list_revision_topics", { subjectId }),
  saveRevisionTopic: (input: RevisionTopicInput) => invoke<RevisionTopic>("save_revision_topic", { input }),
  deleteRevisionTopic: (id: string) => invoke<void>("delete_revision_topic", { id }),

  listAcademicGoals: (subjectId: string) => invoke<AcademicGoal[]>("list_academic_goals", { subjectId }),
  listAllAcademicGoals: () => invoke<AcademicGoal[]>("list_all_academic_goals"),
  saveAcademicGoal: (input: AcademicGoalInput) => invoke<AcademicGoal>("save_academic_goal", { input }),
  deleteAcademicGoal: (id: string) => invoke<void>("delete_academic_goal", { id }),

  listSubjectActivity: (subjectId: string, limit?: number) => invoke<ActivityLog[]>("list_subject_activity", { subjectId, limit }),
  listRecentActivity: (limit?: number) => invoke<ActivityLog[]>("list_recent_activity", { limit }),

  listTimetableEntries: () => invoke<import("../../types/database").TimetableEntry[]>("list_timetable_entries"),
  saveTimetableEntry: (input: import("../../types/database").TimetableEntryInput) => invoke<import("../../types/database").TimetableEntry>("save_timetable_entry", { input }),
  deleteTimetableEntry: (id: string) => invoke<void>("delete_timetable_entry", { id }),

  listCalendarEvents: () => invoke<import("../../types/database").CalendarEvent[]>("list_calendar_events"),
  saveCalendarEvent: (input: import("../../types/database").CalendarEventInput) => invoke<import("../../types/database").CalendarEvent>("save_calendar_event", { input }),
  deleteCalendarEvent: (id: string) => invoke<void>("delete_calendar_event", { id }),

  importAttachment: (entityType: string, entityId: string, fileName: string, mimeType: string | undefined, bytes: number[]) => invoke<import("../../types/database").Attachment>("import_attachment", { entityType, entityId, fileName, mimeType, bytes }),
  listAttachments: (entityType: string, entityId: string) => invoke<import("../../types/database").Attachment[]>("list_attachments", { entityType, entityId }),
  readAttachmentData: (id: string) => invoke<import("../../types/database").AttachmentData>("read_attachment_data", { id }),
  deleteAttachment: (id: string) => invoke<void>("delete_attachment", { id }),

  checkIntegrity: () => invoke<import("../../types/database").IntegrityReport>("check_integrity"),
  createBackup: (destinationDir: string) => invoke<string>("create_backup", { destinationDir }),
  restoreBackup: (backupDir: string) => invoke<void>("restore_backup", { backupDir }),
  exportData: (destinationFile: string) => invoke<string>("export_data", { destinationFile }),
  importData: (sourceFile: string) => invoke<void>("import_data", { sourceFile }),
  pickDirectory: () => invoke<string | null>("pick_directory"),
  pickExportFile: () => invoke<string | null>("pick_export_file"),
  pickImportFile: () => invoke<string | null>("pick_import_file"),
};
