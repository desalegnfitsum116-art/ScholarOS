import { invoke } from "@tauri-apps/api/core";
import type { CreateSubjectInput, DbInfo, SettingEntry, Subject, UpdateSubjectInput } from "../../types/database";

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
};
