"use client";

import { useState } from "react";
import { BookOpen, CalendarCheck, CalendarDays, CircleCheck, MoreHorizontal, Target, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { recommendationGoalLabels } from "../recommendations/practice-recommendation";
import { LearningGoalDialog } from "../workspace/learning-goal-dialog";
import { learningWorkspaceHref } from "../workspace/learning-navigation";
import { learningType, workspaceCard, workspaceIcon, workspaceInset, workspaceMeta, workspaceProgress, workspaceSpacing, workspaceTextAction } from "../workspace/learning-presentation";
import {
  ScheduleActionLink, ScheduleDomainFilter, scheduleDomainCounts, studyActionClass, studyDomainLabels, type ScheduleFilter,
} from "./schedule-presentation";
import {
  canSkipActivity, reviewGroups, studyActivityAction, studyPlanTotals,
  type ReviewSnapshot, type ScheduleCapabilities, type StudyActivity, type StudyPlanAction, type StudyPlanSnapshot,
} from "./study-schedule";

const activityLabels: Record<StudyActivity["status"], string> = {
  ready: "Sẵn sàng", active: "Đang luyện", "sync-pending": "Đang cập nhật", completed: "Hoàn thành",
  skipped: "Đã bỏ qua", abandoned: "Đã kết thúc",
};

export function StudyPlanPage({ snapshot, capability, reviews, phase, onChange, onCheck, resume }: {
  snapshot: StudyPlanSnapshot;
  capability: ScheduleCapabilities;
  reviews?: ReviewSnapshot;
  phase: "ready" | "pending" | "unconfirmed";
  onChange: (action: StudyPlanAction) => Promise<boolean>;
  onCheck: () => void;
  resume?: React.ReactNode;
}) {
  const [filter, setFilter] = useState<ScheduleFilter>("all");
  const [skipItem, setSkipItem] = useState<StudyActivity>();
  const { goal, plan } = snapshot;
  const disabled = phase !== "ready";
  const totals = plan ? studyPlanTotals(plan.activities) : null;
  const reviewCounts = reviews ? reviewGroups(reviews, capability) : null;
  const rows = (plan?.activities ?? [])
    .filter(({ domain }) => !capability.simulationEnabled || filter === "all" || filter === domain)
    .map((item) => ({ item, action: studyActivityAction(item, capability) }));
  const main = rows.find(({ item }) => item.execution?.status === "active" || item.status === "active")
    ?? rows.find(({ action }) => action?.primary);
  const goalLabel = goal ? "Điều chỉnh mục tiêu" : "Thiết lập mục tiêu";

  return (
    <div className={workspaceSpacing}>
      {resume}
      <section className={cn(workspaceCard, "space-y-4")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className={workspaceIcon}><CalendarDays className="size-4" aria-hidden="true" /></span>
            <div>
              <h2 className={learningType.sectionTitle}>Kế hoạch hôm nay</h2>
              <p className={workspaceMeta}>{new Intl.DateTimeFormat("vi-VN", { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${snapshot.localDate}T12:00:00Z`))}</p>
            </div>
          </div>
          {(goal || snapshot.goalOptions) && (
            <LearningGoalDialog licenseClass={snapshot.scope.licenseClass} snapshot={snapshot} label={goalLabel}
              presentation="cards" triggerClassName={workspaceTextAction} disabled={disabled} onSave={(value) => onChange({ kind: "save-goal", goal: value })} />
          )}
        </div>
        {phase === "unconfirmed" && (
          <div className={cn(workspaceInset, "flex flex-wrap items-center justify-between gap-2 p-3")} role="status">
            <p className={learningType.body}>Chưa xác nhận được thay đổi của kế hoạch.</p>
            <Button variant="outline" onClick={onCheck}>Kiểm tra lại</Button>
          </div>
        )}
        {phase === "pending" && <p role="status" className={learningType.body}>Đang xác nhận thay đổi…</p>}
        <dl className="grid gap-4 border-t border-border pt-4 sm:grid-cols-3 sm:divide-x sm:divide-border sm:[&>div:not(:first-child)]:pl-4 [&_dd]:mt-1 [&_dd]:text-[20px] [&_dd]:font-bold [&_dd]:tabular-nums">
          <div><dt className={learningType.body}>Mục tiêu mỗi ngày</dt><dd className={learningType.sectionTitle}>{goal ? `${goal.dailyMinutes} phút` : plan ? `${plan.budgetMinutes} phút` : "—"}</dd></div>
          {totals && (
            <>
              <div><dt className={learningType.body}>Tổng thời lượng dự kiến</dt><dd className={learningType.sectionTitle}>{totals.planned} phút</dd></div>
              <div>
                <dt className={learningType.body}>Hoạt động hoàn thành</dt>
                <dd className={learningType.sectionTitle}>{totals.done}/{totals.total}</dd>
                {totals.total > 0 && (
                  <progress aria-label="Tiến độ kế hoạch" value={totals.done} max={totals.total}
                    className={cn(workspaceProgress, "mt-1.5")} />
                )}
              </div>
            </>
          )}
        </dl>
        {totals && capability.simulationEnabled && totals.planned > 0 && (
          <div className="space-y-2 border-t border-border pt-3">
            <h3 className={learningType.itemTitle}>Phân bổ thời lượng dự kiến</h3>
            <div className="flex h-1.5 overflow-hidden rounded-full bg-[#9bb7eb]" role="img"
              aria-label={`Lý thuyết ${totals.theory} phút · Mô phỏng ${totals.simulation} phút`}>
              <span className="bg-[#0758d9]" style={{ width: `${100 * totals.theory / totals.planned}%` }} />
            </div>
            <div className={cn(workspaceMeta, "flex flex-wrap gap-x-5 gap-y-1")}>
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#0758d9]" aria-hidden="true" />Lý thuyết {totals.theory} phút</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#9bb7eb]" aria-hidden="true" />Mô phỏng {totals.simulation} phút</span>
            </div>
          </div>
        )}
        {!plan && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={learningType.body}>{snapshot.goalOptions && !goal ? "Thiết lập mục tiêu để tạo kế hoạch học tập." : "Hôm nay chưa có kế hoạch học tập."}</p>
            {goal && snapshot.canGenerate && (
              <Button className={studyActionClass} disabled={disabled} onClick={() => void onChange({ kind: "generate" })}>Tạo kế hoạch hôm nay</Button>
            )}
          </div>
        )}
      </section>

      {plan && (
        <section className={cn(workspaceCard, "space-y-3")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className={learningType.sectionTitle}>Hoạt động hôm nay</h2>
              <p className={workspaceMeta}>{capability.simulationEnabled ? "Những hoạt động được đề xuất theo mục tiêu học tập của bạn." : "Bắt đầu với các nội dung giúp bạn làm quen với kiến thức lý thuyết."}</p>
            </div>
            {plan.canReplan && (
              <Button variant="outline" disabled={disabled} onClick={() => void onChange({ kind: "replan" })}>Lập lại kế hoạch</Button>
            )}
          </div>
          {capability.simulationEnabled && <ScheduleDomainFilter value={filter} onChange={setFilter} counts={scheduleDomainCounts(plan.activities)} />}
          {rows.length === 0 && <p className={learningType.body}>Không có hoạt động trong mục này.</p>}
          <ol className="space-y-2">
            {rows.map(({ item, action }) => {
              const Icon = item.status === "completed" ? CircleCheck : item.goal === "EXPLORATION" ? Target : item.domain === "theory" ? BookOpen : Video;
              const highlighted = main?.item.id === item.id;
              const progress = item.status === "active" && item.progress && Number.isSafeInteger(item.progress.completed) &&
                Number.isSafeInteger(item.progress.total) && item.progress.total > 0 &&
                item.progress.completed >= 0 && item.progress.completed <= item.progress.total ? item.progress : undefined;
              return (
                <li key={item.id} className={cn("flex flex-wrap items-center justify-between gap-3 border border-transparent px-3 py-3.5",
                  highlighted ? "rounded-xl border-[#dbe5fb] bg-[#f1f5fe] dark:border-border dark:bg-muted/25" : "border-b-border/60 last:border-b-transparent")}>
                  <div className="flex min-w-0 items-start gap-3">
                    <span className={workspaceIcon}><Icon className="size-4" aria-hidden="true" /></span>
                    <div className="min-w-0 space-y-1">
                      {highlighted && item.goal === "EXPLORATION" && <p className={learningType.label}>Bài luyện đầu tiên</p>}
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <p className={cn(learningType.itemTitle, "break-words")}>{item.title}</p>
                        <span className={item.status === "active" ? learningType.label : workspaceMeta}>{activityLabels[item.status]}</span>
                      </div>
                      <p className={workspaceMeta}>
                        {studyDomainLabels[item.domain]} · {item.estimatedMinutes} phút
                        {item.itemCount !== undefined && ` · ${item.itemCount} ${item.domain === "theory" ? "câu" : "tình huống"}`}
                        {item.goal && ` · ${recommendationGoalLabels[item.goal]}`}
                      </p>
                      {progress ? <div className="space-y-1 pt-1">
                        <p className={workspaceMeta}>Đã hoàn thành {progress.completed}/{progress.total}</p>
                        <progress className={workspaceProgress} aria-label={`Tiến độ ${item.title}`} value={progress.completed} max={progress.total} />
                      </div> : item.execution?.status === "active" && item.execution.cursorLabel &&
                        <p className={workspaceMeta}>{item.execution.cursorLabel}</p>}
                      {item.domain === "simulation" && item.status === "ready" && !capability.simulationReady && (
                        <p className={learningType.body}>Ngân hàng tình huống chưa sẵn sàng.</p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {action && (!disabled || !action.primary) && <ScheduleActionLink href={action.href} primary={highlighted && action.primary}>{action.label}</ScheduleActionLink>}
                    {canSkipActivity(item) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" disabled={disabled} aria-label={`Tùy chọn ${item.title}`}>
                            <MoreHorizontal className="size-4" aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setSkipItem(item)}>Bỏ qua hoạt động</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <section className={cn(workspaceCard, "flex flex-wrap items-center justify-between gap-3")}>
        <div className="flex items-center gap-3">
          <span className={workspaceIcon}><CalendarCheck className="size-4" aria-hidden="true" /></span>
          <div>
            <h2 className={learningType.itemTitle}>Ôn tập đến hạn</h2>
            <p className={learningType.body}>
              {reviewCounts ? (reviewCounts.total ? `${reviewCounts.total} kỹ năng cần ôn lại` : "Chưa có nội dung cần ôn lại.") : "Chưa có dữ liệu lịch ôn tập."}
            </p>
          </div>
        </div>
        <ScheduleActionLink href={learningWorkspaceHref("theory", "reviews")}>Xem lịch ôn tập</ScheduleActionLink>
      </section>

      <AlertDialog open={!!skipItem} onOpenChange={(open) => { if (!open) setSkipItem(undefined); }}>
        <AlertDialogContent className="font-dts">
          <AlertDialogHeader>
            <AlertDialogTitle>Bỏ qua hoạt động?</AlertDialogTitle>
            <AlertDialogDescription>Hoạt động “{skipItem?.title}” sẽ được đánh dấu bỏ qua sau khi xác nhận.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Giữ hoạt động</AlertDialogCancel>
            <AlertDialogAction disabled={disabled} onClick={() => { if (skipItem) void onChange({ kind: "skip", itemId: skipItem.id }); }}>
              Bỏ qua
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
