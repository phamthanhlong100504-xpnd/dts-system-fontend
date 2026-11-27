"use client";

import React from "react";
import { BookOpen, CheckCircle2, Lightbulb, Scale, ShieldCheck } from "lucide-react";

interface FormattedMarkdownProps {
  content: string;
}

function renderFormattedInline(rawText: string): React.ReactNode {
  // 1. Dọn sạch dấu ngoặc điều luật và dấu hoa thị thừa [*** Điều X ***] -> [Điều X]
  const text = rawText
    .replace(/\[\*{1,3}\s*/g, "[")
    .replace(/\s*\*{1,3}\]/g, "]")
    .replace(/\*{3,}/g, "**")
    .replace(/([".?!,])\*\*(?!\w)/g, "$1")
    .replace(/^\s*\*\*\s*/, "")
    .replace(/\s*\*\*\s*$/, "");

  // 2. Tách bold **in đậm** hoặc `inline code`
  const parts = text.split(/(\*\*.*?\*\*|`.*?`)/g);

  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      const inner = part.slice(2, -2).trim();
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {inner}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[11px] text-blue-700"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    // Dọn sạch mọi dấu ** bị sót lại trong văn bản thường
    const cleaned = part.replace(/\*\*/g, "");
    return <span key={idx}>{cleaned}</span>;
  });
}

function preprocessMarkdown(content: string): string {
  let s = content;

  // 1. Dọn dẹp trích dẫn điều luật [*** Khoản 3... 5***] -> [Khoản 3...]
  s = s.replace(/\[\*{1,3}\s*/g, "[").replace(/\s*\*{1,3}\]/g, "]");

  // 2. Tách các mục đánh số lớn (1. TRẢ LỜI TRỰC DIỆN, 2. PHÂN TÍCH CHI TIẾT...) nếu bị viết liền trên cùng 1 dòng
  s = s.replace(
    /(?:^|\n|\s*)(\d+)\.\s*(TRẢ LỜI TRỰC DIỆN|PHÂN TÍCH CHI TIẾT(?: & MẸO GHI NHỚ)?|CĂN CỨ PHÁP LÝ|LỜI KHUYÊN AN TOÀN)[^:\n]*:?\s*/gi,
    "\n\n###SEC:$1:$2###\n\n"
  );

  // 3. Tách "Phân tích" và "Mẹo ghi nhớ" xuống dòng / khối riêng biệt (xuống đầu dòng)
  // Xử lý các dạng: " * **Phân tích:**", "* Phân tích:", "**Phân tích:**", "Phân tích:"
  s = s.replace(
    /(?:\s*\*\s*|\n\s*|\s+)\*\*(Phân tích(?: chi tiết)?):?\*\*:?\s*/gi,
    "\n\n###ANALYSIS###\n\n"
  );
  s = s.replace(
    /(?:\s*\*\s*|\n\s*|\s+)Phân tích(?:\s*chi tiết)?:\s*/gi,
    "\n\n###ANALYSIS###\n\n"
  );

  s = s.replace(
    /(?:\s*\*\s*|\n\s*|\s+)\*\*(Mẹo ghi nhớ(?: thực chiến)?):?\*\*:?\s*/gi,
    "\n\n###TIP###\n\n"
  );
  s = s.replace(
    /(?:\s*\*\s*|\n\s*|\s+)Mẹo ghi nhớ(?:\s*thực chiến)?:\s*/gi,
    "\n\n###TIP###\n\n"
  );

  s = s.replace(
    /(?:\s*\*\s*|\n\s*|\s+)\*\*(Lời khuyên an toàn):?\*\*:?\s*/gi,
    "\n\n###SAFETY###\n\n"
  );

  // 4. Các gạch đầu dòng còn lại dùng "* " chuẩn hóa thành "- "
  s = s.replace(/(?:^|\n)\s*\*\s+/g, "\n- ");

  // 5. Loại bỏ dấu ** thừa ở cuối câu có dấu ngoặc kép (ví dụ: "thấy đông, giảm ga ngay"**.)
  s = s.replace(/([".?!,])\*\*(?!\w)/g, "$1");

  return s;
}

export function FormattedMarkdown({ content }: FormattedMarkdownProps) {
  const normalized = preprocessMarkdown(content);
  const blocks = normalized
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2.5 text-xs sm:text-[13px] leading-relaxed text-slate-700 font-sans">
      {blocks.map((block, index) => {
        // Tiêu đề phần lớn (Ví dụ: 1. TRẢ LỜI TRỰC DIỆN, 2. PHÂN TÍCH...)
        const secMatch = block.match(/^###SEC:(\d+):(.*?)(?:###)?$/i);
        if (secMatch) {
          const num = secMatch[1];
          const title = secMatch[2].trim();
          return (
            <div
              key={index}
              className="mt-3.5 mb-1.5 flex items-center gap-2 pt-1 border-t border-slate-100 first:border-t-0 first:pt-0"
            >
              <span className="flex size-5 items-center justify-center rounded-md bg-blue-100 text-blue-800 text-[11px] font-extrabold shrink-0 shadow-2xs">
                {num}
              </span>
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                {title}
              </span>
            </div>
          );
        }

        // Khối Phân tích chi tiết (xuống đầu dòng, card chuyên biệt có icon)
        if (block.startsWith("###ANALYSIS###")) {
          const body = block.replace(/^###ANALYSIS###\s*/, "");
          return (
            <div
              key={index}
              className="my-2 p-3 rounded-xl bg-blue-50/70 border border-blue-200/70 text-slate-800 shadow-2xs"
            >
              <div className="flex items-center gap-1.5 font-bold text-blue-900 mb-1 text-xs">
                <BookOpen className="size-3.5 text-blue-600 shrink-0" />
                <span>Phân tích chi tiết:</span>
              </div>
              <div className="pl-5 text-slate-700 leading-relaxed font-normal">
                {renderFormattedInline(body)}
              </div>
            </div>
          );
        }

        // Khối Mẹo ghi nhớ thực chiến (xuống tab dưới, card màu hổ phách có icon bóng đèn)
        if (block.startsWith("###TIP###")) {
          const body = block.replace(/^###TIP###\s*/, "");
          return (
            <div
              key={index}
              className="my-2 p-3 rounded-xl bg-amber-50/90 border border-amber-200/90 text-amber-950 shadow-2xs"
            >
              <div className="flex items-center gap-1.5 font-bold text-amber-800 mb-1 text-xs">
                <Lightbulb className="size-3.5 text-amber-600 shrink-0" />
                <span>Mẹo ghi nhớ thực chiến:</span>
              </div>
              <div className="pl-5 text-amber-900 leading-relaxed font-normal">
                {renderFormattedInline(body)}
              </div>
            </div>
          );
        }

        // Khối Lời khuyên an toàn (card màu xanh lá có icon khiên)
        if (block.startsWith("###SAFETY###")) {
          const body = block.replace(/^###SAFETY###\s*/, "");
          return (
            <div
              key={index}
              className="my-2 p-3 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-emerald-950 shadow-2xs"
            >
              <div className="flex items-center gap-1.5 font-bold text-emerald-800 mb-1 text-xs">
                <ShieldCheck className="size-3.5 text-emerald-600 shrink-0" />
                <span>Lời khuyên an toàn:</span>
              </div>
              <div className="pl-5 text-emerald-900 leading-relaxed font-normal">
                {renderFormattedInline(body)}
              </div>
            </div>
          );
        }

        // Heading 3
        if (block.startsWith("### ")) {
          return (
            <h4 key={index} className="text-sm font-bold text-slate-900 mt-2 mb-1">
              {renderFormattedInline(block.replace(/^###\s+/, ""))}
            </h4>
          );
        }

        // Heading 2
        if (block.startsWith("## ")) {
          return (
            <h3 key={index} className="text-sm font-extrabold text-blue-900 mt-2.5 mb-1">
              {renderFormattedInline(block.replace(/^##\s+/, ""))}
            </h3>
          );
        }

        // Bullet List
        if (block.startsWith("- ") || block.includes("\n- ")) {
          const lines = block.split("\n").filter((l) => l.trim().length > 0);
          return (
            <ul key={index} className="list-disc pl-5 space-y-1 my-1.5 text-slate-700">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>
                  {renderFormattedInline(line.replace(/^-\s+/, ""))}
                </li>
              ))}
            </ul>
          );
        }

        // Blockquote
        if (block.startsWith("> ")) {
          return (
            <blockquote
              key={index}
              className="border-l-3 border-blue-500 pl-3 py-1 my-1.5 bg-blue-50/50 rounded-r-md text-xs italic text-slate-700"
            >
              {renderFormattedInline(block.replace(/^>\s+/, ""))}
            </blockquote>
          );
        }

        // Đoạn văn thường
        return (
          <p key={index} className="leading-relaxed">
            {renderFormattedInline(block)}
          </p>
        );
      })}
    </div>
  );
}
