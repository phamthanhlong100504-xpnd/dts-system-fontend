"use client";

import React from "react";
import type { QuestionDetailItem } from "../types";
import { AlertCircle, CheckCircle2, HelpCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface QuestionDetailCardProps {
  detail: QuestionDetailItem;
}

export function QuestionDetailCard({ detail }: QuestionDetailCardProps) {
  if (!detail) return null;

  return (
    <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs text-xs space-y-2.5">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900 flex items-center gap-1.5">
            <HelpCircle className="size-3.5 text-blue-600" />
            Câu hỏi #{detail.sourceQuestionId || detail.questionId}
          </span>
          {detail.chapter && (
            <span className="text-[10px] text-slate-500 font-medium">
              (Chương {detail.chapter})
            </span>
          )}
        </div>

        {detail.isCritical && (
          <Badge className="bg-rose-100 text-rose-700 hover:bg-rose-100 border-none text-[10px] px-1.5 py-0 h-4 font-bold flex items-center gap-0.5">
            <AlertCircle className="size-2.5" /> Điểm liệt
          </Badge>
        )}
      </div>

      <div className="font-semibold text-slate-900 leading-snug">
        {detail.questionText}
      </div>

      {detail.options && detail.options.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {detail.options.map((opt) => {
            const isCorrect = opt.label?.trim().toUpperCase() === detail.correctAnswer?.trim().toUpperCase();

            return (
              <div
                key={opt.label}
                className={`p-2 rounded-lg border flex items-start gap-2 transition-colors ${
                  isCorrect
                    ? "border-emerald-300 bg-emerald-50/70 text-emerald-950 font-medium"
                    : "border-slate-100 bg-slate-50 text-slate-700"
                }`}
              >
                <span
                  className={`size-4.5 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0 ${
                    isCorrect
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {opt.label}
                </span>
                <span className="flex-1">{opt.text}</span>
                {isCorrect && (
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0 mt-0.5" />
                )}
              </div>
            );
          })}
        </div>
      )}

      {detail.explanation && (
        <div className="p-2 rounded-md bg-amber-50/70 border border-amber-200/60 text-amber-900 text-[11px] leading-relaxed">
          <strong>Giải thích đề thi:</strong> {detail.explanation}
        </div>
      )}
    </div>
  );
}
