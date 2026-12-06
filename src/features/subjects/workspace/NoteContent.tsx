import { Fragment, type ReactNode } from "react";

/** Very small, safe markdown subset used for note previews. */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${index++}`;
    if (token.startsWith("**")) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      nodes.push(
        <code key={key} className="rounded bg-bg-muted px-1 py-0.5 font-mono text-[0.85em]">
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

export function NotePreview({ content, className }: { content: string; className?: string }) {
  if (!content.trim()) {
    return <p className="text-sm italic text-text-faint">No content yet.</p>;
  }
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (listItems.length === 0) return;
    const items = listItems;
    listItems = [];
    blocks.push(
      <ul key={`list-${blocks.length}`} className="ml-4 list-disc space-y-0.5">
        {items.map((item, index) => (
          <li key={index}>{renderInline(item, `li-${blocks.length}-${index}`)}</li>
        ))}
      </ul>,
    );
  };

  lines.forEach((line, lineIndex) => {
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    if (bullet) {
      listItems.push(bullet[1]);
      return;
    }
    flushList();
    if (line.startsWith("### ")) {
      blocks.push(
        <h4 key={lineIndex} className="text-sm font-semibold text-text">
          {renderInline(line.slice(4), `h4-${lineIndex}`)}
        </h4>,
      );
    } else if (line.startsWith("## ")) {
      blocks.push(
        <h3 key={lineIndex} className="text-base font-semibold text-text">
          {renderInline(line.slice(3), `h3-${lineIndex}`)}
        </h3>,
      );
    } else if (line.startsWith("# ")) {
      blocks.push(
        <h2 key={lineIndex} className="text-lg font-semibold text-text">
          {renderInline(line.slice(2), `h2-${lineIndex}`)}
        </h2>,
      );
    } else if (line.trim() === "") {
      blocks.push(<div key={lineIndex} className="h-2" />);
    } else {
      blocks.push(
        <p key={lineIndex} className="text-sm leading-relaxed text-text-muted">
          {renderInline(line, `p-${lineIndex}`)}
        </p>,
      );
    }
  });
  flushList();

  return <div className={className}>{blocks.map((block, index) => <Fragment key={index}>{block}</Fragment>)}</div>;
}
