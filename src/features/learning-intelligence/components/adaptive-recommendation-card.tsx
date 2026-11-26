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
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <BrainCircuit className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Gợi ý Câu hỏi Cần ưu tiên Ôn tập
              </h3>
              <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-none text-[10px]">
                Bayesian Knowledge Tracing
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              Thuật toán Bayesian suy luận câu hỏi có xác suất cải thiện điểm số cao nhất
            </p>
          </div>
        </div>

        <Button
          size="sm"
          onClick={handleStartSmartPractice}
          disabled={createPlanMutation.isPending}
          className="bg-blue-600 hover:bg-blue-700 text-white shadow-xs text-xs h-9 px-4 shrink-0"
        >
          {createPlanMutation.isPending ? (
            <>
              <Loader2 className="size-3.5 mr-1.5 animate-spin" />
              Đang tạo đề...
            </>
          ) : (
            <>
              <Sparkles className="size-3.5 mr-1.5" />
              Tạo đề thích ứng (AI)
            </>
          )}
        </Button>
      </div>

      <div className="divide-y divide-slate-100 mt-2">
        {items.map((item, index) => {
          const meta = SKILL_METADATA_MAP[item.skillCode];
          return (
            <div
              key={index}
              className="py-3 flex items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-3">
                <span className="size-6 rounded-md bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-[11px]">
                  #{index + 1}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">
                      Câu hỏi #{item.practiceQuestionId}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      ({meta?.name || item.skillCode})
                    </span>
                  </div>
                  <p className="text-slate-500 text-[11px] mt-0.5">{item.reason}</p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                  Độ ưu tiên: {Math.round(item.priorityScore * 100)}%
                </span>
              </div>
            </div>
          );
        })}

        {items.length === 0 && (
          <div className="py-8 text-center text-slate-400 text-xs">
            Chưa có gợi ý câu hỏi. Hệ thống sẽ đề xuất khi bạn bắt đầu làm bài thi hoặc ôn luyện.
          </div>
        )}
      </div>
    </div>
  );
}
