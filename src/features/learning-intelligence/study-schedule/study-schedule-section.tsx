"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { learningPanel, learningType } from "../workspace/learning-presentation";
import { ReviewSchedulePage } from "./review-schedule-page";
import type { ScheduleFilter } from "./schedule-presentation";
import { StudyPlanPage } from "./study-plan-page";
import type { ScheduleCapabilities, ScheduleScope } from "./study-schedule";
import type { StudyScheduleSource } from "./study-schedule-source";
import { useStudySchedule } from "./use-study-schedule";

export function StudyScheduleSection({ section, scope, capability, source, resume, reviewFilter = "all" }: {
  section: "plan" | "reviews";
  scope: ScheduleScope;
  capability: ScheduleCapabilities;
  source?: StudyScheduleSource;
  resume?: React.ReactNode;
  reviewFilter?: ScheduleFilter;
}) {
  const { available, plan, reviews, phase, refreshPlan, changePlan } = useStudySchedule(scope, capability, section, source);
  const title = section === "plan" ? "Kế hoạch học tập" : "Lịch ôn tập";
  const query = section === "plan" ? plan : reviews;

  if (!available || query.isPending || query.isError) {
    return (
      <section className={cn(learningPanel, "space-y-3")}>
        <h2 className={learningType.sectionTitle}>{title}</h2>
        <p role="status" className={learningType.body}>
          {!available ? `${title} hiện chưa khả dụng.`
            : query.isError ? `Chưa tải được ${title.toLocaleLowerCase("vi-VN")}.` : "Đang tải dữ liệu…"}
        </p>
        {available && query.isError && <Button variant="outline" onClick={() => void (section === "plan" ? refreshPlan() : reviews.refetch())}>Thử lại</Button>}
      </section>
    );
  }

  if (section === "plan" && plan.data) {
    return <StudyPlanPage snapshot={plan.data} capability={capability} reviews={reviews.isSuccess ? reviews.data : undefined}
      phase={phase === "ready" && plan.isFetching ? "pending" : phase}
      onChange={changePlan} onCheck={() => void refreshPlan()} resume={resume} />;
  }
  return reviews.data ? <ReviewSchedulePage key={reviewFilter} initialFilter={reviewFilter} snapshot={reviews.data} capability={capability} /> : null;
}
