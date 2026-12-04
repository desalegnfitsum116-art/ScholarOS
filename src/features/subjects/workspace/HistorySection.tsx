import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { EmptyState } from "../../../components/ui/EmptyState";
import { db } from "../../../lib/tauri/database";
import type { ActivityLog } from "../../../types/database";

export function HistorySection({ subjectId }: { subjectId: string }) {
  const [items, setItems] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let ok = true;
    (async () => { try { const r = await db.listSubjectActivity(subjectId, 100); if (ok) setItems(r); } finally { if (ok) setLoading(false); } })();
    return () => { ok = false; };
  }, [subjectId]);

  if (loading) return <p className="text-sm text-text-muted">Loading activity...</p>;
  return (
    <div>
      <h2 className="mb-4 text-lg font-semibold">Subject History</h2>
      {items.length === 0 ? <EmptyState icon={Clock} title="No activity yet" description="Subject activity will appear here as you create and update records." /> : (
        <div className="space-y-2">
          {items.map((a) => (
            <div key={a.id} className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4">
              <div className="mt-0.5 rounded-full bg-bg-muted p-2 text-text-muted"><Clock size={14} /></div>
              <div><p className="font-medium text-sm">{a.title}</p><p className="text-xs text-text-muted">{a.action} · {new Date(a.createdAt).toLocaleString()}</p></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
