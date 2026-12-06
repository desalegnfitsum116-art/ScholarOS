import type { Subject, WorkspaceBlock } from "../../../../types/database";
import { ChecklistBlock, CustomInformationBlock, CustomTextBlock, ImportantLinksBlock } from "./CustomBlocks";
import {
  ActivityBlock,
  AssignmentsBlock,
  CertificatesBlock,
  FeedbackBlock,
  GoalsBlock,
  NotesBlock,
  OverviewBlock,
  PerformanceSummaryBlock,
  PinnedNotesBlock,
  ResourcesBlock,
  RevisionBlock,
  TestResultsBlock,
  UpcomingDeadlinesBlock,
} from "./DataBlocks";

interface BlockContentProps {
  subject: Subject;
  block: WorkspaceBlock;
  onUpdateConfig: (blockId: string, configuration: string) => void;
}

export function BlockContent({ subject, block, onUpdateConfig }: BlockContentProps) {
  const subjectId = subject.id;
  switch (block.blockType) {
    case "overview": return <OverviewBlock subject={subject} block={block} />;
    case "notes": return <NotesBlock subjectId={subjectId} block={block} />;
    case "test_results": return <TestResultsBlock subjectId={subjectId} block={block} />;
    case "assignments": return <AssignmentsBlock subjectId={subjectId} block={block} />;
    case "resources": return <ResourcesBlock subjectId={subjectId} block={block} />;
    case "feedback": return <FeedbackBlock subjectId={subjectId} block={block} />;
    case "certificates": return <CertificatesBlock subjectId={subjectId} block={block} />;
    case "revision": return <RevisionBlock subjectId={subjectId} block={block} />;
    case "goals": return <GoalsBlock subjectId={subjectId} block={block} />;
    case "recent_activity": return <ActivityBlock subjectId={subjectId} block={block} />;
    case "custom_text": return <CustomTextBlock block={block} onUpdateConfig={onUpdateConfig} />;
    case "checklist": return <ChecklistBlock block={block} onUpdateConfig={onUpdateConfig} />;
    case "important_links": return <ImportantLinksBlock block={block} onUpdateConfig={onUpdateConfig} />;
    case "pinned_notes": return <PinnedNotesBlock subjectId={subjectId} block={block} />;
    case "upcoming_deadlines": return <UpcomingDeadlinesBlock subjectId={subjectId} block={block} />;
    case "performance_summary": return <PerformanceSummaryBlock subjectId={subjectId} block={block} />;
    case "custom_information": return <CustomInformationBlock block={block} onUpdateConfig={onUpdateConfig} />;
    default:
      return <p className="rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-sm text-danger">This block type is not supported. Restore the default layout or remove the block.</p>;
  }
}
