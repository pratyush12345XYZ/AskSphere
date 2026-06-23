import React from "react";

interface MarkdownTextProps {
  text: string;
}

export const MarkdownText: React.FC<MarkdownTextProps> = ({ text }) => {
  if (!text) return null;

  // Split text by lines to parse blocks
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  
  let inList = false;
  let listItems: string[] = [];

  const flushList = (key: number) => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`list-${key}`} className="list-disc pl-5 flex flex-col gap-1 my-2">
          {listItems.map((item, idx) => (
            <li key={idx} className="text-sm text-text-primary">
              {parseInlineMarkdown(item)}
            </li>
          ))}
        </ul>
      );
      listItems = [];
      inList = false;
    }
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();

    // 1. Unordered lists grouping
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      inList = true;
      listItems.push(trimmed.substring(2));
      return;
    }

    // If we were in a list but the current line is not a list item, flush the list
    if (inList && !trimmed.startsWith("- ") && !trimmed.startsWith("* ")) {
      flushList(idx);
    }

    // 2. Headers
    if (trimmed.startsWith("### ")) {
      elements.push(
        <h4 key={idx} className="text-sm font-semibold text-text-primary mt-4 mb-2">
          {parseInlineMarkdown(trimmed.substring(4))}
        </h4>
      );
    } else if (trimmed.startsWith("## ")) {
      elements.push(
        <h3 key={idx} className="text-base font-semibold text-text-primary mt-5 mb-2">
          {parseInlineMarkdown(trimmed.substring(3))}
        </h3>
      );
    } else if (trimmed.startsWith("# ")) {
      elements.push(
        <h2 key={idx} className="text-lg font-semibold text-text-primary mt-6 mb-3">
          {parseInlineMarkdown(trimmed.substring(2))}
        </h2>
      );
    } 
    // 3. Horizontal Rule
    else if (trimmed === "---" || trimmed === "***") {
      elements.push(<hr key={idx} className="my-4 border-border-default" />);
    }
    // 4. Regular Paragraph or Empty line
    else {
      if (trimmed === "") {
        elements.push(<div key={idx} className="h-2" />);
      } else {
        elements.push(
          <p key={idx} className="text-sm text-text-primary leading-relaxed my-2">
            {parseInlineMarkdown(trimmed)}
          </p>
        );
      }
    }
  });

  // Final list flush if file ended while inside list
  if (inList) {
    flushList(lines.length);
  }

  return <div className="flex flex-col gap-0.5">{elements}</div>;
};

// Inline bolding and code blocks parser
const parseInlineMarkdown = (text: string): React.ReactNode[] => {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*.*?\*\*|`.*?`)/g;
  const splits = text.split(regex);

  splits.forEach((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      parts.push(
        <strong key={i} className="font-semibold text-text-primary">
          {part.slice(2, -2)}
        </strong>
      );
    } else if (part.startsWith("`") && part.endsWith("`")) {
      parts.push(
        <code key={i} className="px-1.5 py-0.5 font-mono text-[11px] bg-bg-hover text-accent-text border border-border-default rounded-xs">
          {part.slice(1, -1)}
        </code>
      );
    } else {
      parts.push(part);
    }
  });

  return parts;
};
export default MarkdownText;
