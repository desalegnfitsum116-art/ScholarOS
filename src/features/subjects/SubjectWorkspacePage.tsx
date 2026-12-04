import { useParams, Link } from "react-router-dom";
import { ArrowLeft, BookOpen } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { EmptyState } from "../../components/ui/EmptyState";
import { DEMO_SUBJECTS } from "../../data/demo";

export function SubjectWorkspacePage() {
  const { id } = useParams();
  const subject = DEMO_SUBJECTS.find((s) => s.id === id);

  if (!subject) {
    return (
      <div className="p-6 lg:p-8">
        <PageHeader title="Subject not found" description="The requested subject workspace could not be found." />
        <EmptyState icon={BookOpen} title="Unknown subject" description="This demo subject does not exist. Select a subject from the sidebar or subjects page." />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <Link to="/subjects" className="mb-4 inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text"><ArrowLeft size={14} /> Back to subjects</Link>
      <PageHeader
        eyebrow="Subject workspace"
        title={subject.name}
        description={`${subject.teacher ?? "No teacher assigned"} · Demo workspace shell. Full subject workspaces with notes, tests, assignments, resources, feedback, certificates, revision, goals, and history are planned for Phases 3–4.`}
      />
      <EmptyState
        icon={BookOpen}
        title="Workspace foundation ready"
        description="This route confirms subject navigation is working. Persistent subject records and full workspace sections will be implemented in Phases 3 and 4."
      />
    </div>
  );
}
