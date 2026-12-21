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

// Không thay đổi lý do gốc trong dữ liệu dùng để tạo bài ôn.
function displayQuestionReason(reason: string) {
  switch (reason?.trim().replace(/\s+/g, " ")) {
    case "Câu hỏi khám phá giúp hệ thống đánh giá năng lực nhóm kỹ năng mới.":
      return "Đánh giá mức độ nắm vững kỹ năng mới.";
    case "Câu hỏi mới cùng kỹ năng đang yếu để kiểm chứng khả năng vận dụng thực tế.":
      return "Câu mới giúp củng cố kiến thức còn yếu.";
    case "Nội dung đến hạn ôn tập chống quên theo lịch giãn cách.":
      return "Đã đến lúc ôn lại để ghi nhớ lâu hơn.";
    case "Câu điểm liệt quan trọng cần duy trì độ chính xác tuyệt đối.":
      return "Câu điểm liệt cần trả lời chính xác.";
    case "Câu hỏi tổng hợp giúp duy trì sự đa dạng kiến thức.":
      return "Câu tổng hợp giúp ôn nhiều chủ đề.";
    default:
      return reason;
  }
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
    <div className="rounded-2xl border border-[#dce2ee] bg-white shadow-[0_3px_12px_rgba(31,41,55,0.05)] min-w-0 p-4 sm:px-5 sm:pt-[18px] sm:pb-1">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 border-b border-[#e4eaf3] pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="hidden sm:flex size-[35px] rounded-[10px] bg-[#eef4ff] text-[#0758d9] items-center justify-center shrink-0">
            <ListChecks className="size-[19px]" />
          </div>
          <h3 className="text-[16.5px] sm:text-[17.5px] font-bold tracking-[-0.02em] text-[#10192c]">
            Câu hỏi nên ưu tiên ôn tập
          </h3>
        </div>

        <Button
          size="default"
          onClick={handleStartSmartPractice}
          disabled={isBusy}
          className="bg-[#0758d9] hover:bg-[#0649b8] text-white text-[14.5px] sm:text-[15px]/5 font-semibold h-9 px-3 sm:px-4 rounded-[10px] gap-2 shrink-0 cursor-pointer"
        >
          {isBusy ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Đang chuẩn bị...
            </>
          ) : (
            <>
              Tạo bài ôn tập
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
        <p className="col-span-full text-[15px] text-[#475569]">
          Các câu hỏi thuộc những chủ đề bạn hay nhầm hoặc chưa nắm vững.
        </p>
      </div>

      <div className="divide-y divide-[#e4eaf3] max-h-[410px] overflow-y-auto overflow-x-hidden [scrollbar-width:thin] [scrollbar-color:#c4d1e9_#f0f4fa]">
        {items.map((item, index) => {
          const meta = SKILL_METADATA_MAP[item.skillCode];
          return (
            <div
              key={index}
              className="min-h-[82px] py-3 flex flex-col items-start min-[540px]:flex-row min-[540px]:items-center justify-between gap-2 sm:gap-3 hover:bg-[#f8faff] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="size-[34px] rounded-lg bg-[#eef4ff] text-[#0758d9] font-semibold flex items-center justify-center text-[15px]/5 shrink-0 tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[16.5px] font-bold text-[#10192c] break-words">
                      Câu hỏi {item.sourceQuestionId ?? item.practiceQuestionId}
                    </span>
                    <span className="text-[14.5px] font-medium text-[#475569] sm:pl-2.5 sm:border-l sm:border-[#d5dfef] break-words">
                      {meta?.name || item.skillCode}
                    </span>
                  </div>
                  <p className="text-[#475569] text-[14.5px] mt-1 leading-[22px] break-words" title={item.reason}>
                    {displayQuestionReason(item.reason)}
                  </p>
                </div>
              </div>

              <div className="ml-12 min-[540px]:ml-0 shrink-0 text-right">
                <span className="text-[14.5px] font-semibold px-2.5 py-1.5 rounded-lg bg-[#eef4ff] text-[#0758d9] whitespace-nowrap inline-block">
                  Ưu tiên {Math.round(item.priorityScore * 100)}%
                </span>
              </div>
            </div>
          );
        })}

        {items.length === 0 && (
          <div className="py-10 text-center text-[#526482] text-[15px]/5">
            Chưa có gợi ý câu hỏi. Hệ thống sẽ đề xuất sau khi bạn hoàn thành một số lượt ôn luyện.
          </div>
        )}
      </div>
    </div>
  );
}
