import { create } from "zustand";
import { db } from "../lib/tauri/database";
import type { CreateSubjectInput, Subject, UpdateSubjectInput } from "../types/database";

interface SubjectState {
  subjects: Subject[];
  archivedSubjects: Subject[];
  loading: boolean;
  error: string | null;
  initialized: boolean;
  loadSubjects: () => Promise<void>;
  createSubject: (input: CreateSubjectInput) => Promise<Subject>;
  updateSubject: (input: UpdateSubjectInput) => Promise<Subject>;
  archiveSubject: (subject: Subject) => Promise<void>;
  restoreSubject: (subject: Subject) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
}

function getErrorMessage(e: unknown): string {
  if (typeof e === "string") return e;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "An unexpected error occurred.";
}

export const useSubjectStore = create<SubjectState>((set, get) => ({
  subjects: [],
  archivedSubjects: [],
  loading: false,
  error: null,
  initialized: false,

  loadSubjects: async () => {
    set({ loading: true, error: null });
    try {
      const [active, all] = await Promise.all([db.listSubjects(false), db.listSubjects(true)]);
      set({ subjects: active, archivedSubjects: all.filter((s) => s.status === "archived"), loading: false, initialized: true });
    } catch (e) {
      set({ error: getErrorMessage(e), loading: false, initialized: true });
    }
  },

  createSubject: async (input) => {
    const created = await db.createSubject(input);
    await get().loadSubjects();
    return created;
  },

  updateSubject: async (input) => {
    const updated = await db.updateSubject(input);
    await get().loadSubjects();
    return updated;
  },

  archiveSubject: async (subject) => {
    await db.updateSubject({ ...subject, name: subject.name, status: "archived", description: subject.description ?? undefined, teacher: subject.teacher ?? undefined, academicLevel: subject.academicLevel ?? undefined, startDate: subject.startDate ?? undefined, customTags: subject.customTags ?? undefined, icon: subject.icon, color: subject.color });
    await get().loadSubjects();
  },

  restoreSubject: async (subject) => {
    await db.updateSubject({ ...subject, name: subject.name, status: "active", description: subject.description ?? undefined, teacher: subject.teacher ?? undefined, academicLevel: subject.academicLevel ?? undefined, startDate: subject.startDate ?? undefined, customTags: subject.customTags ?? undefined, icon: subject.icon, color: subject.color });
    await get().loadSubjects();
  },

  deleteSubject: async (id) => {
    await db.deleteSubject(id);
    await get().loadSubjects();
  },
}));
