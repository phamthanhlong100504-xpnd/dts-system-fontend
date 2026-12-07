"use client";

import React, { useState } from "react";
import type { RecommendedQuestionItem } from "../types";
import { SKILL_METADATA_MAP } from "../types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BrainCircuit, Check, Flame, HelpCircle, Loader2, PlayCircle, Sparkles } from "lucide-react";
import { useCreateStudyPlan } from "../use-learning-intelligence";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface AdaptiveRecommendationCardProps {
  items: RecommendedQuestionItem[];
  licenseClass: string;
}

export function AdaptiveRecommendationCard({
  items,
  licenseClass,
}: AdaptiveRecommendationCardProps) {
  const router = useRouter();
  const createPlanMutation = useCreateStudyPlan();

  const handleStartSmartPractice = () => {
    createPlanMutation.mutate(
      { licenseClass, targetQuestionCount: 20 },
      {
        onSuccess: (plan) => {
          toast.success("Đã khởi tạo kế hoạch ôn tập thông minh từ AI!");
          // Có thể điều hướng sang trang luyện tập hoặc hiển thị dialog
          router.push("/practice");
        },
        onError: (err) => {
          toast.error("Không thể tạo kế hoạch ôn tập lúc này: " + (err instanceof Error ? err.message : "Lỗi server"));
        },
      }
    );
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-xs flex flex-col h-full">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div className="size-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <BrainCircuit className="size-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-xl font-bold text-slate-900">
                Gợi ý Câu hỏi Cần ưu tiên Ôn tập
              </h3>
              <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-none text-xs px-2.5 py-1 whitespace-nowrap">
                Bayesian Knowledge Tracing
              </Badge>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              Thuật toán Bayesian suy luận câu hỏi có xác suất cải thiện điểm số cao nhất
            </p>
          </div>
        </div>

        <Button
          size="default"
          onClick={handleStartSmartPractice}
          disabled={createPlanMutation.isPending}
          className="bg-blue-600 hover:bg-blue-700 text-white shadow-xs text-sm sm:text-base font-semibold h-11 px-5 shrink-0"
        >
          {createPlanMutation.isPending ? (
            <>
              <Loader2 className="size-4 mr-2 animate-spin" />
              Đang tạo đề...
            </>
          ) : (
            <>
              <Sparkles className="size-4 mr-2" />
              Tạo đề thích ứng (AI)
            </>
          )}
        </Button>
      </div>

      <div className="divide-y divide-slate-100 mt-3 max-h-[540px] overflow-y-auto overflow-x-hidden pr-1">
        {items.map((item, index) => {
          const meta = SKILL_METADATA_MAP[item.skillCode];
          return (
            <div
              key={index}
              className="py-4 px-2 flex items-center justify-between gap-4 hover:bg-slate-50/80 rounded-2xl transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span className="size-10 rounded-xl bg-slate-100 text-slate-800 font-bold flex items-center justify-center text-sm shrink-0">
                  #{index + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base sm:text-lg font-bold text-slate-900">
                      Câu hỏi #{item.practiceQuestionId}
                    </span>
                    <span className="text-sm font-medium text-slate-500">
                      ({meta?.name || item.skillCode})
                    </span>
                  </div>
                  <p className="text-slate-600 text-sm mt-1 leading-snug break-words">{item.reason}</p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <span className="text-sm font-bold px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 whitespace-nowrap inline-block">
                  Độ ưu tiên: {Math.round(item.priorityScore * 100)}%
                </span>
              </div>
            </div>
          );
        })}

        {items.length === 0 && (
          <div className="py-12 text-center text-slate-500 text-base">
            Chưa có gợi ý câu hỏi. Hệ thống sẽ đề xuất khi bạn bắt đầu làm bài thi hoặc ôn luyện.
          </div>
        )}
      </div>
    </div>
  );
}
