import { useCallback, useEffect, useState } from "react";
import { Database, RefreshCw, HardDrive, FolderOpen, ShieldCheck, Download, Upload, ArchiveRestore } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { ConfirmDialog } from "../../components/feedback/ConfirmDialog";
import { db } from "../../lib/tauri/database";
import type { DbInfo, IntegrityReport } from "../../types/database";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function DataManagementPage() {
  const [info, setInfo] = useState<DbInfo | null>(null);
  const [integrity, setIntegrity] = useState<IntegrityReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [confirmImport, setConfirmImport] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await db.getInfo();
      setInfo(result);
    } catch (e) {
      const msg = typeof e === "string" ? e : e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "Failed to load database info. This page requires the Tauri desktop runtime.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label); setError(null); setStatus(null);
    try { await fn(); } catch (e: any) { setError(e?.message || String(e)); }
    finally { setBusy(null); }
  };

  const handleBackup = () => void run("backup", async () => {
    const dir = await db.pickDirectory();
    if (!dir) return;
    const path = await db.createBackup(dir);
    setStatus(`Backup created: ${path}`);
    await load();
  });

  const handleRestorePick = () => void run("restore-pick", async () => {
    const dir = await db.pickDirectory();
    if (!dir) return;
    setPendingPath(dir);
    setConfirmRestore(true);
  });

  const handleRestore = () => void run("restore", async () => {
    if (!pendingPath) return;
    await db.restoreBackup(pendingPath);
    setConfirmRestore(false);
    setPendingPath(null);
    setStatus("Backup restored. Reloading application data...");
    await load();
    setTimeout(() => window.location.reload(), 600);
  });

  const handleExport = () => void run("export", async () => {
    const file = await db.pickExportFile();
    if (!file) return;
    const path = await db.exportData(file);
    setStatus(`Data exported: ${path}`);
  });

  const handleImportPick = () => void run("import-pick", async () => {
    const file = await db.pickImportFile();
    if (!file) return;
    setPendingPath(file);
    setConfirmImport(true);
  });

  const handleImport = () => void run("import", async () => {
    if (!pendingPath) return;
    await db.importData(pendingPath);
    setConfirmImport(false);
    setPendingPath(null);
    setStatus("Data imported. Reloading application data...");
    await load();
    setTimeout(() => window.location.reload(), 600);
  });

  const handleIntegrity = () => void run("integrity", async () => {
    const report = await db.checkIntegrity();
    setIntegrity(report);
    setStatus(report.ok ? "Integrity check passed." : "Integrity check found issues.");
  });

  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        title="Data Management"
        description="Manage local storage, backups, exports, and integrity checks. All data stays on this device."
        actions={<Button onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh</Button>}
      />

      {error && <Card className="mb-6 border-danger/30"><CardContent className="p-4 text-sm text-danger">{error}</CardContent></Card>}
      {status && <Card className="mb-6 border-primary/20"><CardContent className="p-4 text-sm text-primary">{status}</CardContent></Card>}

      {info ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Database</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-3"><Database size={16} className="mt-0.5 text-text-muted" /><div><p className="text-text-muted">Database path</p><p className="break-all text-text">{info.dbPath}</p></div></div>
              <div className="flex items-start gap-3"><HardDrive size={16} className="mt-0.5 text-text-muted" /><div><p className="text-text-muted">Database size</p><p className="text-text">{formatBytes(info.dbSizeBytes)}</p></div></div>
              <div className="flex items-start gap-3"><FolderOpen size={16} className="mt-0.5 text-text-muted" /><div><p className="text-text-muted">Attachments directory</p><p className="break-all text-text">{info.attachmentsDir}</p></div></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Record counts</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-md bg-bg-subtle p-3"><p className="text-2xl font-semibold text-text">{info.subjectCount}</p><p className="text-text-muted">Subjects</p></div>
                <div className="rounded-md bg-bg-subtle p-3"><p className="text-2xl font-semibold text-text">{info.noteCount}</p><p className="text-text-muted">Notes</p></div>
                <div className="rounded-md bg-bg-subtle p-3"><p className="text-2xl font-semibold text-text">{info.assignmentCount}</p><p className="text-text-muted">Assignments</p></div>
                <div className="rounded-md bg-bg-subtle p-3"><p className="text-2xl font-semibold text-text">{info.attachmentCount}</p><p className="text-text-muted">Attachments</p></div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Backup &amp; restore</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-text-muted">Create a full local backup including the SQLite database and attachment files. Restore replaces current local data.</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={handleBackup} disabled={!!busy}><Database size={16} /> {busy === "backup" ? "Creating..." : "Create backup"}</Button>
                <Button variant="secondary" onClick={handleRestorePick} disabled={!!busy}><ArchiveRestore size={16} /> Restore backup</Button>
              </div>
              <p className="text-xs text-text-faint">Restore is destructive to current data. Create a backup first if needed.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Export &amp; import</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-text-muted">Export database records as JSON, or import a previously exported ScholarOS JSON file. Attachments are included in full folder backups; JSON export includes attachment metadata.</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={handleExport} disabled={!!busy}><Download size={16} /> Export JSON</Button>
                <Button variant="secondary" onClick={handleImportPick} disabled={!!busy}><Upload size={16} /> Import JSON</Button>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Data integrity</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-text-muted">Run SQLite integrity and foreign-key checks, and verify attachment files exist on disk.</p>
              <Button variant="secondary" onClick={handleIntegrity} disabled={!!busy}><ShieldCheck size={16} /> {busy === "integrity" ? "Checking..." : "Run integrity check"}</Button>
              {integrity && (
                <div className={`rounded-md border p-3 text-sm ${integrity.ok ? "border-success/30 bg-success-soft/30" : "border-warning/30 bg-warning-soft/30"}`}>
                  <p className="font-medium">{integrity.ok ? "Integrity check passed" : "Issues found"}</p>
                  <p className="text-text-muted">SQLite integrity: {integrity.integrityCheck} · Foreign key violations: {integrity.foreignKeyViolations}</p>
                  {integrity.missingAttachmentFiles.length > 0 && <p className="text-danger">Missing attachment files: {integrity.missingAttachmentFiles.join(", ")}</p>}
                  {integrity.orphanAttachments.length > 0 && <p className="text-warning">Orphan attachment files: {integrity.orphanAttachments.length} (not referenced by DB)</p>}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : !loading && !error ? (
        <EmptyState icon={Database} title="No database info" description="Database information will appear here when available." />
      ) : null}

      <ConfirmDialog open={confirmRestore} title="Restore backup?" description={`This will replace your current local database and attachments with the selected backup: ${pendingPath ?? ""}. Current data will be overwritten.`} confirmLabel="Restore" destructive onClose={() => { setConfirmRestore(false); setPendingPath(null); }} onConfirm={() => void handleRestore()} />
      <ConfirmDialog open={confirmImport} title="Import JSON data?" description={`This will import records from ${pendingPath ?? ""} using INSERT OR REPLACE by ID. Create a backup first if you are unsure.`} confirmLabel="Import" destructive onClose={() => { setConfirmImport(false); setPendingPath(null); }} onConfirm={() => void handleImport()} />
    </div>
  );
}
