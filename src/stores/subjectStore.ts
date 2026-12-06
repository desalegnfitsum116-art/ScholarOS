import { create } from "zustand";
import { db } from "../lib/tauri/database";
import type {
  CreateSubjectGroupInput,
  CreateSubjectInput,
  Subject,
  SubjectGroup,
  UpdateSubjectGroupInput,
  UpdateSubjectInput,
} from "../types/database";

interface SubjectState {
  subjects: Subject[];
  archivedSubjects: Subject[];
  groups: SubjectGroup[];
  loading: boolean;
  error: string | null;
  initialized: boolean;
  loadSubjects: () => Promise<void>;
  loadGroups: () => Promise<void>;
  createSubject: (input: CreateSubjectInput) => Promise<Subject>;
  updateSubject: (input: UpdateSubjectInput) => Promise<Subject>;
  archiveSubject: (subject: Subject) => Promise<void>;
  restoreSubject: (subject: Subject) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
  createGroup: (input: CreateSubjectGroupInput) => Promise<SubjectGroup>;
  updateGroup: (input: UpdateSubjectGroupInput) => Promise<SubjectGroup>;
  deleteGroup: (id: string) => Promise<void>;
  reorderGroups: (groupIds: string[]) => Promise<void>;
  setFavorite: (id: string, favorite: boolean) => Promise<void>;
  moveToGroup: (subjectId: string, groupId: string | null) => Promise<void>;
  reorderSubjects: (subjectIds: string[]) => Promise<void>;
  touchSubject: (id: string) => Promise<void>;
}

function getErrorMessage(e: unknown): string {
  if (typeof e === "string") return e;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "An unexpected error occurred.";
}

function splitSubjects(all: Subject[]): { active: Subject[]; archived: Subject[] } {
  return {
    active: all.filter((subject) => subject.status === "active"),
    archived: all.filter((subject) => subject.status === "archived"),
  };
}

function replaceSubject(subjects: Subject[], updated: Subject): Subject[] {
  return subjects.map((subject) => (subject.id === updated.id ? updated : subject));
}

export const useSubjectStore = create<SubjectState>((set, get) => ({
  subjects: [],
  archivedSubjects: [],
  groups: [],
  loading: false,
  error: null,
  initialized: false,

  loadSubjects: async () => {
    set({ loading: true, error: null });
    try {
      const [active, all, groups] = await Promise.all([
        db.listSubjects(false),
        db.listSubjects(true),
        db.listSubjectGroups(),
      ]);
      const { archived } = splitSubjects(all);
      set({ subjects: active, archivedSubjects: archived, groups, loading: false, initialized: true });
    } catch (e) {
      set({ error: getErrorMessage(e), loading: false, initialized: true });
    }
  },

  loadGroups: async () => {
    try {
      const groups = await db.listSubjectGroups();
      set({ groups });
    } catch (e) {
      set({ error: getErrorMessage(e) });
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

  createGroup: async (input) => {
    const group = await db.createSubjectGroup(input);
    set({ groups: [...get().groups, group] });
    return group;
  },

  updateGroup: async (input) => {
    const group = await db.updateSubjectGroup(input);
    set({ groups: get().groups.map((item) => (item.id === group.id ? group : item)) });
    return group;
  },

  deleteGroup: async (id) => {
    await db.deleteSubjectGroup(id);
    await get().loadSubjects();
  },

  reorderGroups: async (groupIds) => {
    const groups = await db.reorderSubjectGroups(groupIds);
    set({ groups });
  },

  setFavorite: async (id, favorite) => {
    const updated = await db.setSubjectFavorite(id, favorite);
    set({
      subjects: replaceSubject(get().subjects, updated),
      archivedSubjects: replaceSubject(get().archivedSubjects, updated),
    });
  },

  moveToGroup: async (subjectId, groupId) => {
    const updated = await db.moveSubjectToGroup(subjectId, groupId);
    set({
      subjects: replaceSubject(get().subjects, updated),
      archivedSubjects: replaceSubject(get().archivedSubjects, updated),
    });
  },

  reorderSubjects: async (subjectIds) => {
    const all = await db.reorderSubjects(subjectIds);
    const { active, archived } = splitSubjects(all);
    set({ subjects: active, archivedSubjects: archived });
  },

  touchSubject: async (id) => {
    const now = new Date().toISOString();
    set({
      subjects: get().subjects.map((subject) =>
        subject.id === id ? { ...subject, lastOpenedAt: now } : subject,
      ),
    });
    try {
      await db.touchSubject(id);
    } catch {
      // Recents are a convenience; a failed touch must never block opening a subject.
    }
  },
}));
