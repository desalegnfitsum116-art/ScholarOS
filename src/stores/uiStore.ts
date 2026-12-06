import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Accent, ThemeMode } from "../types";
import { DEFAULT_ACCENT, isAccent } from "../lib/accents";

const THEMES: ThemeMode[] = ["light", "dark", "system"];

/**
 * Sanitise persisted preferences so a stale or corrupted localStorage value can
 * never leave the UI on an unknown theme or accent.
 */
function mergePersisted(persistedState: unknown, currentState: UIState): UIState {
  const persisted = (persistedState ?? {}) as Partial<UIState>;
  const theme = THEMES.includes(persisted.theme as ThemeMode) ? (persisted.theme as ThemeMode) : currentState.theme;
  return {
    ...currentState,
    sidebarCollapsed: typeof persisted.sidebarCollapsed === "boolean" ? persisted.sidebarCollapsed : currentState.sidebarCollapsed,
    theme,
    accent: isAccent(persisted.accent) ? persisted.accent : currentState.accent,
    displayName: typeof persisted.displayName === "string" ? persisted.displayName : currentState.displayName,
  };
}

interface UIState {
  sidebarCollapsed: boolean;
  theme: ThemeMode;
  accent: Accent;
  displayName: string;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  setAccent: (accent: Accent) => void;
  setDisplayName: (name: string) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      theme: "system",
      accent: DEFAULT_ACCENT,
      displayName: "Student",
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent }),
      setDisplayName: (displayName) => set({ displayName }),
    }),
    { name: "scholaros-ui", merge: mergePersisted },
  ),
);
