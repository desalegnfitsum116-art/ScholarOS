import { Outlet, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, FileText, Briefcase, FolderOpen, Award, Target } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { ThemeSync } from "./ThemeSync";
import { Modal } from "../ui/Modal";
import { Input } from "../ui/Input";
import { SubjectFormModal } from "../../features/subjects/SubjectFormModal";
import { useSubjectStore } from "../../stores/subjectStore";
import { db } from "../../lib/tauri/database";
import type { Assignment, Resource, Certificate, AcademicGoal } from "../../types/database";
import { useUpdateStore } from "../../stores/updateStore";

type SearchResult = { kind: string; title: string; subtitle: string; path: string };

export function AppShell() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [goals, setGoals] = useState<AcademicGoal[]>([]);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const navigate = useNavigate();
  const loadSubjects = useSubjectStore((s) => s.loadSubjects);
  const createSubject = useSubjectStore((s) => s.createSubject);
  const subjects = useSubjectStore((s) => s.subjects);

  useEffect(() => { void loadSubjects(); }, [loadSubjects]);
  useEffect(() => { void useUpdateStore.getState().init(); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen(true); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    setLoading(true);
    Promise.all([db.listAllAssignments(), db.listAllResources(), db.listAllCertificates(), db.listAllAcademicGoals()])
      .then(([a, r, c, g]) => { setAssignments(a); setResources(r); setCerts(c); setGoals(g); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [searchOpen]);

  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const q = query.trim().toLowerCase();
  const results = useMemo<SearchResult[]>(() => {
    if (!q) return [];
    const out: SearchResult[] = [];
    subjects.forEach((s) => { if (`${s.name} ${s.description || ""} ${s.teacher || ""}`.toLowerCase().includes(q)) out.push({ kind: "Subject", title: s.name, subtitle: s.teacher || "Subject workspace", path: `/subjects/${s.id}` }); });
    assignments.forEach((a) => { if (`${a.title} ${a.description || ""}`.toLowerCase().includes(q)) out.push({ kind: "Assignment", title: a.title, subtitle: subjectMap[a.subjectId]?.name || "Assignment", path: `/subjects/${a.subjectId}?tab=assignments` }); });
    resources.forEach((r) => { if (`${r.title} ${r.description || ""} ${r.url || ""}`.toLowerCase().includes(q)) out.push({ kind: "Resource", title: r.title, subtitle: subjectMap[r.subjectId]?.name || "Resource", path: `/subjects/${r.subjectId}?tab=resources` }); });
    certs.forEach((c) => { if (`${c.title} ${c.issuingOrganization || ""} ${c.description || ""}`.toLowerCase().includes(q)) out.push({ kind: "Certificate", title: c.title, subtitle: c.subjectId ? subjectMap[c.subjectId]?.name || "Certificate" : "Certificate", path: c.subjectId ? `/subjects/${c.subjectId}?tab=certificates` : "/portfolio" }); });
    goals.forEach((g) => { if (`${g.title} ${g.description || ""}`.toLowerCase().includes(q)) out.push({ kind: "Goal", title: g.title, subtitle: subjectMap[g.subjectId]?.name || "Goal", path: `/subjects/${g.subjectId}?tab=goals` }); });
    return out.slice(0, 30);
  }, [q, subjects, assignments, resources, certs, goals, subjectMap]);

  const iconFor = (kind: string) => kind === "Subject" ? BookOpen : kind === "Assignment" ? Briefcase : kind === "Resource" ? FolderOpen : kind === "Certificate" ? Award : kind === "Goal" ? Target : FileText;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg text-text">
      <ThemeSync />
      <Sidebar onOpenSearch={() => { setQuery(""); setSearchOpen(true); }} onAddSubject={() => setSubjectModalOpen(true)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Search" description="Search your local subjects, assignments, resources, certificates, and goals." wide>
        <div className="space-y-4">
          <Input placeholder="Search subjects, assignments, resources..." aria-label="Search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} />
          {loading ? <p className="text-sm text-text-muted">Loading local records...</p> : !q ? <p className="text-sm text-text-muted">Type to search across your local academic records.</p> : results.length === 0 ? <p className="text-sm text-text-muted">No results found.</p> : (
            <div className="max-h-[50vh] overflow-y-auto space-y-1">
              {results.map((r, i) => { const Icon = iconFor(r.kind); return (
                <button key={`${r.kind}-${r.path}-${i}`} className="w-full flex items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-surface-hover" onClick={() => { setSearchOpen(false); navigate(r.path); }}>
                  <Icon size={16} className="text-text-muted shrink-0" />
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium text-text truncate">{r.title}</p><p className="text-xs text-text-muted truncate">{r.kind} · {r.subtitle}</p></div>
                </button>
              ); })}
            </div>
          )}
        </div>
      </Modal>

      <SubjectFormModal open={subjectModalOpen} onClose={() => setSubjectModalOpen(false)} onSubmit={async (input) => { await createSubject(input); }} />
    </div>
  );
}
