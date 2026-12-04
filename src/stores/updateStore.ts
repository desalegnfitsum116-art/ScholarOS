import { create } from "zustand";
import { getVersion } from "@tauri-apps/api/app";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

export type UpdateStatus = "idle" | "checking" | "up-to-date" | "available" | "downloading" | "installing" | "ready-to-restart" | "error";

export interface UpdateState {
  status: UpdateStatus;
  currentVersion: string | null;
  availableVersion: string | null;
  releaseNotes: string | null;
  releaseDate: string | null;
  downloadProgress: number; // 0-100
  downloadedBytes: number;
  totalBytes: number | null;
  error: string | null;
  dismissedVersion: string | null;
  lastCheckedAt: string | null;
  updateObj: Update | null;
  init: () => Promise<void>;
  checkForUpdates: (manual?: boolean) => Promise<void>;
  downloadAndInstall: () => Promise<void>;
  restartApp: () => Promise<void>;
  dismiss: () => void;
  clearError: () => void;
}

let periodicTimer: ReturnType<typeof setInterval> | null = null;
let initStarted = false;
const CHECK_INTERVAL_MS = 60 * 60 * 1000; // 60 minutes
const MIN_CHECK_GAP_MS = 5 * 60 * 1000; // 5 minutes cache
const GITHUB_LATEST_RELEASE_API = "https://api.github.com/repos/desalegnfitsum116-art/ScholarOS/releases/latest";

function isNoReleaseError(msg: string): boolean {
  const m = msg.toLowerCase();
  return m.includes("404") || m.includes("not found") || m.includes("no release") || m.includes("could not fetch") && m.includes("latest.json") || m.includes("release json");
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  status: "idle",
  currentVersion: null,
  availableVersion: null,
  releaseNotes: null,
  releaseDate: null,
  downloadProgress: 0,
  downloadedBytes: 0,
  totalBytes: null,
  error: null,
  dismissedVersion: null,
  lastCheckedAt: null,
  updateObj: null,

  init: async () => {
    if (initStarted) return;
    initStarted = true;
    try {
      const v = await getVersion();
      set({ currentVersion: v });
    } catch {
      // not running in tauri or unavailable
    }
    // initial check
    void get().checkForUpdates(false);
    // periodic checks
    if (!periodicTimer) {
      periodicTimer = setInterval(() => { void get().checkForUpdates(false); }, CHECK_INTERVAL_MS);
    }
  },

  checkForUpdates: async (manual = false) => {
    const { status, lastCheckedAt } = get();
    if (status === "checking" || status === "downloading" || status === "installing") return;
    if (!manual && lastCheckedAt) {
      const elapsed = Date.now() - new Date(lastCheckedAt).getTime();
      if (elapsed < MIN_CHECK_GAP_MS) return;
    }
    set({ status: "checking", error: null });
    try {
      const currentVersion = get().currentVersion ?? await getVersion().catch(() => null);
      if (currentVersion) set({ currentVersion });

      // Primary secure install path: Tauri updater endpoint (GitHub Releases latest.json)
      const update = await check();
      set({ lastCheckedAt: new Date().toISOString() });
      if (update) {
        set({
          status: "available",
          availableVersion: update.version,
          releaseNotes: update.body ?? null,
          releaseDate: update.date ?? null,
          updateObj: update,
          error: null,
        });
        return;
      }

      // No updater artifact found. Query GitHub Releases API to distinguish no-releases vs missing updater assets.
      try {
        const res = await fetch(GITHUB_LATEST_RELEASE_API, { headers: { Accept: "application/vnd.github+json" } });
        if (res.status === 404) {
          set({ status: "up-to-date", availableVersion: null, releaseNotes: null, releaseDate: null, updateObj: null, error: null });
          return;
        }
        if (res.status === 403) {
          // rate limit or forbidden - don't break app
          set({ status: "up-to-date", availableVersion: null, releaseNotes: null, releaseDate: null, updateObj: null, error: null });
          return;
        }
        if (res.ok) {
          const rel = await res.json();
          if (rel?.draft || rel?.prerelease) {
            set({ status: "up-to-date", availableVersion: null, releaseNotes: null, releaseDate: null, updateObj: null, error: null });
            return;
          }
          const tag = String(rel?.tag_name || rel?.name || "").replace(/^v/i, "");
          const current = get().currentVersion || "0.0.0";
          if (tag && tag !== current) {
            // Release exists but no latest.json/updater artifact - inform user clearly
            set({
              status: "error",
              availableVersion: tag,
              releaseNotes: rel?.body ?? null,
              releaseDate: rel?.published_at ?? null,
              updateObj: null,
              error: `A newer release (${tag}) was found on GitHub, but no compatible updater artifact (latest.json) is available for this platform. Please install the release manually from GitHub Releases or ensure the release includes updater artifacts.`,
            });
            return;
          }
        }
      } catch {
        // ignore GitHub API supplementary check failure
      }

      set({ status: "up-to-date", availableVersion: null, releaseNotes: null, releaseDate: null, updateObj: null, error: null });
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e?.message || String(e);
      set({ lastCheckedAt: new Date().toISOString() });
      // No published releases / missing latest.json is not fatal
      if (isNoReleaseError(msg)) {
        // Try GitHub API to be explicit
        try {
          const res = await fetch(GITHUB_LATEST_RELEASE_API, { headers: { Accept: "application/vnd.github+json" } });
          if (res.ok) {
            const rel = await res.json();
            if (!rel?.draft && !rel?.prerelease) {
              const tag = String(rel?.tag_name || rel?.name || "").replace(/^v/i, "");
              if (tag && tag !== (get().currentVersion || "")) {
                set({ status: "error", availableVersion: tag, releaseNotes: rel?.body ?? null, releaseDate: rel?.published_at ?? null, updateObj: null, error: `A newer release (${tag}) was found on GitHub, but updater metadata is missing (latest.json). Please install manually or publish updater artifacts.` });
                return;
              }
            }
          }
        } catch { /* ignore */ }
        set({ status: "up-to-date", error: null, updateObj: null, availableVersion: null, releaseNotes: null });
        return;
      }
      // Network/API unavailable - app must remain usable
      set({ status: "error", error: `Update check failed: ${msg}` });
    }
  },

  downloadAndInstall: async () => {
    const { updateObj, status } = get();
    if (!updateObj || status === "downloading" || status === "installing") return;
    set({ status: "downloading", error: null, downloadProgress: 0, downloadedBytes: 0, totalBytes: null });
    try {
      let downloaded = 0;
      let total: number | null = null;
      await updateObj.downloadAndInstall((event) => {
        if (event.event === "Started") {
          total = event.data.contentLength ?? null;
          downloaded = 0;
          set({ totalBytes: total, downloadedBytes: 0, downloadProgress: 0 });
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          const pct = total ? Math.min(100, Math.round((downloaded / total) * 100)) : 0;
          set({ downloadedBytes: downloaded, totalBytes: total, downloadProgress: pct });
        } else if (event.event === "Finished") {
          set({ downloadProgress: 100, status: "installing" });
        }
      });
      set({ status: "ready-to-restart", downloadProgress: 100 });
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e?.message || String(e);
      set({ status: "error", error: `Update failed: ${msg}` });
    }
  },

  restartApp: async () => {
    try {
      await relaunch();
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e?.message || String(e);
      set({ status: "error", error: `Restart failed: ${msg}. Please close and reopen ScholarOS.` });
    }
  },

  dismiss: () => {
    const { availableVersion } = get();
    if (availableVersion) set({ dismissedVersion: availableVersion });
  },

  clearError: () => set({ error: null, status: get().updateObj ? "available" : "idle" }),
}));
