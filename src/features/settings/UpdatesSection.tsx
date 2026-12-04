import { useEffect } from "react";
import { Download, RefreshCw, CheckCircle2, AlertCircle, RotateCcw, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { useUpdateStore } from "../../stores/updateStore";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function UpdatesSection() {
  const store = useUpdateStore();
  const { status, currentVersion, availableVersion, releaseNotes, releaseDate, downloadProgress, downloadedBytes, totalBytes, error, lastCheckedAt, dismissedVersion } = store;

  useEffect(() => { void store.init(); }, []); // init is idempotent

  const isDismissed = availableVersion && dismissedVersion === availableVersion;
  const showAvailable = status === "available" && !isDismissed;

  return (
    <Card>
      <CardHeader><CardTitle>Updates</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <div><span className="text-text-muted">Installed version: </span><span className="font-medium text-text">{currentVersion ?? "Unknown"}</span></div>
          {availableVersion && <div><span className="text-text-muted">Latest available: </span><span className="font-medium text-text">{availableVersion}</span></div>}
          {status === "up-to-date" && <Badge tone="success"><CheckCircle2 size={12} /> Up to date</Badge>}
          {status === "checking" && <Badge>Checking...</Badge>}
          {showAvailable && <Badge tone="primary">Update available</Badge>}
          {status === "ready-to-restart" && <Badge tone="success">Ready to restart</Badge>}
        </div>

        {lastCheckedAt && <p className="text-xs text-text-muted">Last checked: {new Date(lastCheckedAt).toLocaleString()}</p>}

        {error && (
          <div className="rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger flex items-start gap-2">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <div className="flex-1"><p>{error}</p><Button variant="ghost" size="sm" className="mt-2" onClick={() => store.clearError()}>Dismiss</Button></div>
          </div>
        )}

        {showAvailable && (
          <div className="rounded-md border border-primary/20 bg-primary-soft/20 p-3 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-text">ScholarOS {availableVersion} is available</p>
                {releaseDate && <p className="text-xs text-text-muted">Released: {new Date(releaseDate).toLocaleString()}</p>}
              </div>
              <Button variant="ghost" size="sm" onClick={() => store.dismiss()}>Dismiss</Button>
            </div>
            {releaseNotes && (
              <div>
                <p className="text-xs font-medium text-text-muted uppercase tracking-wider mb-1">Release notes</p>
                <div className="text-sm text-text-muted whitespace-pre-wrap max-h-40 overflow-y-auto rounded bg-bg-subtle p-2">{releaseNotes}</div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void store.downloadAndInstall()}><Download size={16} /> Download &amp; Install</Button>
            </div>
          </div>
        )}

        {(status === "downloading" || status === "installing") && (
          <div className="space-y-2">
            <p className="text-sm text-text-muted">{status === "installing" ? "Installing update..." : "Downloading update..."}</p>
            <div className="h-2 rounded-full bg-bg-muted overflow-hidden"><div className="h-full bg-primary transition-all" style={{ width: `${downloadProgress}%` }} /></div>
            <p className="text-xs text-text-muted">{downloadProgress}%{totalBytes ? ` · ${formatBytes(downloadedBytes)} / ${formatBytes(totalBytes)}` : downloadedBytes ? ` · ${formatBytes(downloadedBytes)}` : ""}</p>
          </div>
        )}

        {status === "ready-to-restart" && (
          <div className="rounded-md border border-success/30 bg-success-soft/30 p-3 space-y-2">
            <p className="text-sm text-text">Update downloaded and installed. Restart ScholarOS to finish applying the update.</p>
            <Button variant="primary" onClick={() => void store.restartApp()}><RotateCcw size={16} /> Restart now</Button>
          </div>
        )}

        {status === "up-to-date" && !error && (
          <p className="text-sm text-text-muted flex items-center gap-2"><Info size={14} /> No updates available. You’re running the latest available version, or no release has been published yet.</p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void store.checkForUpdates(true)} disabled={status === "checking" || status === "downloading" || status === "installing"}><RefreshCw size={16} className={status === "checking" ? "animate-spin" : ""} /> Check for updates</Button>
        </div>
        <p className="text-xs text-text-faint">Updates are checked from the configured GitHub Releases source. If GitHub is unavailable, ScholarOS continues to work normally.</p>
      </CardContent>
    </Card>
  );
}
