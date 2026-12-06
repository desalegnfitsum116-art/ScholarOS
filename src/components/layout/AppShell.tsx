import { Outlet, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { Sidebar } from "./Sidebar";
import { ThemeSync } from "./ThemeSync";
import { GlobalSearch } from "./GlobalSearch";
import { SubjectFormModal } from "../../features/subjects/SubjectFormModal";
import { ToastHost } from "../feedback/ToastHost";
import { useSubjectStore } from "../../stores/subjectStore";
import { toast } from "../../stores/toastStore";
import { useUpdateStore } from "../../stores/updateStore";

const NEW_NOTE_EVENT = "scholaros:new-note";

/** Shortcuts should never hijack typing inside an editor, input, or select. */
function isEditableTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  const tag = element.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || element.isContentEditable;
}

export function AppShell() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const navigate = useNavigate();
  const loadSubjects = useSubjectStore((s) => s.loadSubjects);
  const createSubject = useSubjectStore((s) => s.createSubject);

  useEffect(() => { void loadSubjects(); }, [loadSubjects]);
  useEffect(() => { void useUpdateStore.getState().init(); }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();

      if (key === "k") {
        event.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (isEditableTarget(event.target)) return;

      if (event.key === ",") {
        event.preventDefault();
        navigate("/settings");
        return;
      }
      if (key === "n" && event.shiftKey) {
        event.preventDefault();
        setSubjectModalOpen(true);
        return;
      }
      if (key === "n") {
        event.preventDefault();
        // NotesSection listens for this and opens its editor when it is mounted.
        window.dispatchEvent(new CustomEvent(NEW_NOTE_EVENT));
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [navigate]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg text-text">
      <ThemeSync />
      <Sidebar onOpenSearch={() => setSearchOpen(true)} onAddSubject={() => setSubjectModalOpen(true)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastHost />

      <SubjectFormModal
        open={subjectModalOpen}
        onClose={() => setSubjectModalOpen(false)}
        onSubmit={async (input) => {
          try {
            const subject = await createSubject(input);
            toast.success("Subject created", `"${subject.name}" is ready in your workspace.`);
          } catch (error) {
            toast.error("Could not create subject", typeof error === "string" ? error : "Please try again.");
            throw error;
          }
        }}
      />
    </div>
  );
}
