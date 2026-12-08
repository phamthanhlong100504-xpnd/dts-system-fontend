"use client";

import React, { useState } from "react";
import type { RecommendedQuestionItem } from "../types";
import { SKILL_METADATA_MAP } from "../types";
import { Button } from "@/components/ui/button";
import { ArrowRight, ListChecks, Loader2 } from "lucide-react";
import { useCreateStudyPlan } from "../use-learning-intelligence";
import { startStudyPlanSession } from "../learning-intelligence-service";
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
  const [starting, setStarting] = useState(false);

  const handleStartSmartPractice = async () => {
    if (starting || createPlanMutation.isPending) return;
    setStarting(true);
    try {
      const plan = await createPlanMutation.mutateAsync({
        licenseClass,
        targetQuestionCount: 15,
      });

      let practiceSessionId = plan.planId;
      let questions = plan.questions;

      try {
        const started = await startStudyPlanSession(
          plan.planId,
          `plan-start:${plan.planId}`
        );
        if (started.practiceSessionId) {
          practiceSessionId = started.practiceSessionId;
        }
        if (Array.isArray(started.questionSnapshot) && started.questionSnapshot.length > 0) {
          questions = started.questionSnapshot;
        }
      } catch {
        // Fallback smoothly using planId & plan.questions if /start fails
      }

      if (typeof window !== "undefined") {
        sessionStorage.setItem(
          `dts:adaptive-session:${plan.planId}`,
          JSON.stringify({
            planId: plan.planId,
            practiceSessionId,
            licenseClass,
            mode: "adaptive",
            reason: plan.reason,
            questions,
          })
        );
      }

      toast.success("Đã chuẩn bị bài ôn tập phù hợp với bạn!");
      router.push(
        `/adaptive-learning/practice?planId=${encodeURIComponent(
          plan.planId
        )}&licenseClass=${encodeURIComponent(licenseClass)}&mode=adaptive`
      );
    } catch (err) {
      toast.error(
        "Chưa thể tạo bài ôn tập lúc này: " +
          (err instanceof Error ? err.message : "Vui lòng thử lại sau")
      );
    } finally {
      setStarting(false);
    }
  };

  const isBusy = starting || createPlanMutation.isPending;

  return (
    <div className="bg-white rounded-2xl border border-[#dce2ee] p-6 sm:p-7 shadow-sm flex flex-col h-full">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#eaecf0]">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div className="size-11 rounded-xl bg-[#eef2ff] text-[#0758d9] flex items-center justify-center shrink-0">
            <ListChecks className="size-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xl font-bold text-[#0b1427]">
              Câu hỏi nên ưu tiên ôn tập
            </h3>
            <p className="text-sm sm:text-base text-[#475467] mt-1">
              Những câu hỏi thuộc phần kiến thức bạn hay nhầm hoặc chưa vững
            </p>
          </div>
        </div>

        <Button
          size="default"
          onClick={handleStartSmartPractice}
          disabled={isBusy}
          className="bg-[#0758d9] hover:bg-[#0649b8] text-white shadow-xs text-sm sm:text-base font-semibold h-11 px-5 rounded-xl shrink-0 cursor-pointer"
        >
          {isBusy ? (
            <>
              <Loader2 className="size-4 mr-2 animate-spin" />
              Đang chuẩn bị...
            </>
          ) : (
            <>
              Tạo bài ôn tập
              <ArrowRight className="size-4 ml-2" />
            </>
          )}
        </Button>
      </div>

      <div className="divide-y divide-[#eaecf0] mt-3 max-h-[540px] overflow-y-auto overflow-x-hidden pr-1">
        {items.map((item, index) => {
          const meta = SKILL_METADATA_MAP[item.skillCode];
          return (
            <div
              key={index}
              className="py-4 px-2 flex items-center justify-between gap-4 hover:bg-[#f8faff] rounded-xl transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span className="size-10 rounded-xl bg-[#eef2ff] text-[#0758d9] font-bold flex items-center justify-center text-sm shrink-0">
                  #{index + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base sm:text-lg font-bold text-[#0b1427]">
                      Câu hỏi #{item.practiceQuestionId}
                    </span>
                    <span className="text-sm font-medium text-[#475467]">
                      ({meta?.name || item.skillCode})
                    </span>
                  </div>
                  <p className="text-[#475467] text-sm mt-1 leading-snug break-words">{item.reason}</p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <span className="text-sm font-semibold px-3 py-1.5 rounded-lg bg-[#eef2ff] text-[#0758d9] whitespace-nowrap inline-block">
                  Ưu tiên: {Math.round(item.priorityScore * 100)}%
                </span>
              </div>
            </div>
          );
        })}

        {items.length === 0 && (
          <div className="py-12 text-center text-[#667085] text-base">
            Chưa có gợi ý câu hỏi. Hệ thống sẽ đề xuất sau khi bạn hoàn thành một số lượt ôn luyện.
          </div>
        )}
      </div>
    </div>
  );
}
