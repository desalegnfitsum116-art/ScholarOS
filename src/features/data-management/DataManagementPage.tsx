import { useCallback, useEffect, useState } from "react";
import { Database, RefreshCw, HardDrive, FolderOpen } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { db } from "../../lib/tauri/database";
import type { DbInfo } from "../../types/database";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function DataManagementPage() {
  const [info, setInfo] = useState<DbInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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

  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        title="Data Management"
        description="Local database and storage foundation. Backups, import/export, and integrity checks will be expanded in Phase 7."
        actions={<Button onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh</Button>}
      />

      {error && (
        <Card className="mb-6 border-danger/30">
          <CardContent className="p-4 text-sm text-danger">{error}</CardContent>
        </Card>
      )}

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

          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Backup &amp; restore</CardTitle></CardHeader>
            <CardContent>
              <EmptyState icon={Database} title="Backup tools planned for Phase 7" description="Backup creation, restoration, export/import, attachment management, and database integrity checks will be implemented in Phase 7." />
            </CardContent>
          </Card>
        </div>
      ) : !loading && !error ? (
        <EmptyState icon={Database} title="No database info" description="Database information will appear here when available." />
      ) : null}
    </div>
  );
}
