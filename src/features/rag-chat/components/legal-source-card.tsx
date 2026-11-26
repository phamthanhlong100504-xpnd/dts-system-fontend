"use client";

import React, { useState } from "react";
import type { LegalSourceItem } from "../types";
import { BookMarked, ChevronDown, ChevronUp, Scale, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface LegalSourceCardProps {
  sources: LegalSourceItem[];
}

export function LegalSourceCard({ sources }: LegalSourceCardProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!sources || sources.length === 0) return null;

  return (
    <div className="mt-3 rounded-xl border border-blue-200/80 bg-blue-50/40 overflow-hidden text-xs">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-2.5 bg-blue-100/60 hover:bg-blue-100 transition-colors text-blue-900 font-semibold"
      >
        <span className="flex items-center gap-2">
          <Scale className="size-3.5 text-blue-700" />
          <span>Căn cứ pháp luật & Điều luật đối chiếu ({sources.length})</span>
        </span>
        <span className="flex items-center gap-1 text-[11px] font-normal text-blue-700">
          {isOpen ? "Thu gọn" : "Xem chi tiết"}
          {isOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </span>
      </button>

      {isOpen && (
        <div className="p-3 space-y-3 divide-y divide-blue-100/80">
          {sources.map((src, index) => (
            <div key={src.sourceId || index} className={index > 0 ? "pt-2.5" : ""}>
              <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                <span className="font-bold text-blue-950 flex items-center gap-1">
                  <BookMarked className="size-3 text-blue-600" />
                  {src.citation || `${src.documentNumber} - Điều ${src.article}`}
                </span>
                <Badge
                  variant="outline"
                  className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] px-1.5 py-0 h-4"
                >
                  <ShieldCheck className="size-2.5 mr-0.5" /> Có hiệu lực
                </Badge>
              </div>

              <div className="text-[11px] font-medium text-slate-700 mb-1">
                {src.documentTitle}
              </div>

              <div className="p-2 rounded bg-white/80 border border-blue-100 text-slate-600 italic text-[11.5px] leading-relaxed">
                &ldquo;{src.snippet}&rdquo;
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
