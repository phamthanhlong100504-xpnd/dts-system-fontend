"use client";

import React from "react";

interface FormattedMarkdownProps {
  content: string;
}

export function FormattedMarkdown({ content }: FormattedMarkdownProps) {
  // Tách văn bản thành các đoạn văn
  const paragraphs = content.split(/\n\s*\n/);

  const renderFormattedText = (text: string) => {
    // Render bold **text** và inline code `code`
    const parts = text.split(/(\*\*.*?\*\*|`.*?`)/g);

    return parts.map((part, index) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={index} className="font-bold text-slate-900">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code
            key={index}
            className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[12px] text-blue-700"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <span key={index}>{part}</span>;
    });
  };

  return (
    <div className="space-y-2 text-sm leading-relaxed text-slate-800">
      {paragraphs.map((p, pIndex) => {
        const trimmed = p.trim();

        // Header 3
        if (trimmed.startsWith("### ")) {
          return (
            <h4 key={pIndex} className="text-base font-bold text-slate-900 mt-2 mb-1">
              {trimmed.replace(/^###\s+/, "")}
            </h4>
          );
        }
        // Header 2
        if (trimmed.startsWith("## ")) {
          return (
            <h3 key={pIndex} className="text-base font-extrabold text-blue-900 mt-3 mb-1">
              {trimmed.replace(/^##\s+/, "")}
            </h3>
          );
        }
        // Blockquote
        if (trimmed.startsWith("> ")) {
          return (
            <blockquote
              key={pIndex}
              className="border-l-3 border-blue-500 pl-3 py-1 my-1.5 bg-blue-50/50 rounded-r-md text-xs italic text-slate-700"
            >
              {renderFormattedText(trimmed.replace(/^>\s+/, ""))}
            </blockquote>
          );
        }
        // Bullet list
        if (trimmed.includes("\n- ") || trimmed.startsWith("- ")) {
          const lines = trimmed.split("\n");
          return (
            <ul key={pIndex} className="list-disc pl-5 space-y-1 my-1">
              {lines.map((line, lIndex) => {
                const itemText = line.replace(/^-\s+/, "");
                return <li key={lIndex}>{renderFormattedText(itemText)}</li>;
              })}
            </ul>
          );
        }
        // Numbered list
        if (/^\d+\.\s/.test(trimmed)) {
          const lines = trimmed.split("\n");
          return (
            <ol key={pIndex} className="list-decimal pl-5 space-y-1 my-1">
              {lines.map((line, lIndex) => {
                const itemText = line.replace(/^\d+\.\s+/, "");
                return <li key={lIndex}>{renderFormattedText(itemText)}</li>;
              })}
            </ol>
          );
        }

        return <p key={pIndex}>{renderFormattedText(trimmed)}</p>;
      })}
    </div>
  );
}
