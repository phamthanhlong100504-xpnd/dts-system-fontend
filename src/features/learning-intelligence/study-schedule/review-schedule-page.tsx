"use client";

import { useState } from "react";
import { BookOpen, CalendarClock, CircleAlert, Info, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { learningWorkspaceHref } from "../workspace/learning-navigation";
import { learningType, workspaceCard, workspaceIcon, workspaceMeta, workspaceSpacing } from "../workspace/learning-presentation";
import { ScheduleActionLink, ScheduleDomainFilter, scheduleDomainCounts, studyDomainLabels, type ScheduleFilter } from "./schedule-presentation";
import {
  dueReviewAction, localDateAt, reviewGroups, type ReviewSnapshot, type ScheduleCapabilities,
} from "./study-schedule";

export function ReviewSchedulePage({ snapshot, capability, initialFilter = "all" }: {
  snapshot: ReviewSnapshot;
  capability: ScheduleCapabilities;
  initialFilter?: ScheduleFilter;
}) {
  const [filter, setFilter] = useState<ScheduleFilter>(initialFilter);
  const counts = reviewGroups(snapshot, capability);
  const domainCounts = scheduleDomainCounts([...counts.overdue, ...counts.today]);
  const groups = [
    { key: "overdue", title: "Quá hạn", items: counts.overdue, color: "text-[#a73536] dark:text-[#fba3a6]", icon: CircleAlert },
    { key: "today", title: "Đến hạn hôm nay", items: counts.today, color: learningType.label, icon: CalendarClock },
  ].map((group) => ({
    ...group,
    items: group.items.filter(({ domain }) => !capability.simulationEnabled || filter === "all" || domain === filter),
  }));
  const unavailable = snapshot.unavailableDomains?.filter((domain) => filter === "all" || filter === domain) ?? [];
  const allRows = groups.flatMap(({ items }) => items);
  const main = allRows.find((item) => item.execution?.status === "active" && dueReviewAction(item, capability)) ??
    allRows.find((item) => dueReviewAction(item, capability)?.primary);

  return (
    <div className={workspaceSpacing}>
      <section className={cn(workspaceCard, "space-y-4")}>
        <div className="flex items-center gap-3">
          <span className={workspaceIcon}><CalendarClock className="size-4" aria-hidden="true" /></span>
          <div><h2 className={learningType.sectionTitle}>Tổng quan ôn tập</h2>
            <p className={workspaceMeta}>Theo dõi các nội dung đến hạn.</p></div>
        </div>
        <dl className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3 sm:divide-x sm:divide-border sm:[&>div:not(:first-child)]:pl-4">
          <div><dt className={workspaceMeta}>Kỹ năng cần ôn lại</dt>
            <dd className="text-[20px] font-bold tabular-nums">{counts.total}</dd>
            {capability.simulationEnabled && <dd className={workspaceMeta}>{domainCounts.theory} lý thuyết · {domainCounts.simulation} mô phỏng</dd>}
          </div>
          <div><dt className={workspaceMeta}>Quá hạn</dt>
            <dd className="text-[20px] font-bold tabular-nums text-[#b42318] dark:text-red-300">{counts.overdue.length}</dd>
            <dd className={workspaceMeta}>Nên ưu tiên ôn lại</dd>
          </div>
          <div><dt className={workspaceMeta}>Đến hạn hôm nay</dt>
            <dd className="text-[20px] font-bold tabular-nums text-[#0758d9] dark:text-[#a3c7ff]">{counts.today.length}</dd>
            <dd className={workspaceMeta}>Nội dung cần ôn trong ngày</dd>
          </div>
        </dl>
      </section>
      <section className={cn(workspaceCard, "space-y-4")}>
        <div className="space-y-1">
          <h2 className={learningType.sectionTitle}>Nội dung cần ôn tập</h2>
          <p className={workspaceMeta}>Ôn lại từng kỹ năng để củng cố kết quả học tập.</p>
        </div>
        {capability.simulationEnabled && <ScheduleDomainFilter value={filter} onChange={setFilter} counts={domainCounts} />}
        {unavailable.length > 0 && (
          <p className={learningType.body}>Lịch ôn tập {unavailable.map((domain) => studyDomainLabels[domain].toLowerCase()).join(", ")} đang chờ dữ liệu.</p>
        )}
        {!allRows.length && unavailable.length === 0 && (
          <div className="space-y-1">
            <p className={learningType.body}>{counts.total ? "Không có nội dung cần ôn trong mục này." : "Chưa có nội dung cần ôn lại."}</p>
            {!counts.total && <ScheduleActionLink href={learningWorkspaceHref("theory", "plan")}>Xem kế hoạch học tập</ScheduleActionLink>}
          </div>
        )}
        {groups.map(({ key, title, items, color, icon: GroupIcon }) => items.length > 0 && (
          <section key={key} className="space-y-2">
            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <h3 className={cn("flex items-center gap-2 text-[14px] font-semibold", color)}>
                <GroupIcon className="size-4" aria-hidden="true" />{title}
              </h3>
              <span className={workspaceMeta}>{items.length} kỹ năng</span>
            </div>
            <ol className="space-y-2">
              {items.map((item) => {
                const Icon = item.domain === "theory" ? BookOpen : Video;
                const action = dueReviewAction(item, capability);
                const primary = main?.id === item.id && action?.primary;
                const dueDate = localDateAt(item.dueAt, snapshot.timezone);
                return (
                  <li key={item.id} className={cn("flex flex-wrap items-center justify-between gap-3 border border-transparent px-3 py-3",
                    primary ? "rounded-xl border-[#dbe5fb] bg-[#f1f5fe] dark:border-border dark:bg-muted/25" : "border-b-border/60 last:border-b-transparent")}>
                    <div className="flex min-w-0 items-start gap-3">
                      <span className={workspaceIcon}><Icon className="size-4" aria-hidden="true" /></span>
                      <div className="min-w-0">
                        <p className={cn(learningType.itemTitle, "break-words")}>{item.title}</p>
                        <p className={learningType.body}>
                          {studyDomainLabels[item.domain]}
                          {dueDate && <> · {key === "today" ? "Đến hạn hôm nay" : <>Đến hạn <time dateTime={dueDate}>{dueDate.split("-").reverse().join("/")}</time></>}</>}
                        </p>
                        {key === "overdue" && <p className="text-[13px] font-semibold text-[#b42318] dark:text-red-300">Quá hạn</p>}
                        {item.execution?.status === "sync-pending" && <p className={learningType.label}>Đang cập nhật kết quả ôn tập.</p>}
                        {item.execution?.status === "checking" && <p className={learningType.label}>Đang kiểm tra phiên ôn tập.</p>}
                        {!item.execution && item.domain === "simulation" && !capability.simulationReady && (
                          <p className={learningType.body}>Ngân hàng tình huống chưa sẵn sàng.</p>
                        )}
                      </div>
                    </div>
                    {action && <ScheduleActionLink href={action.href} primary={primary}>
                      {primary && action.label === "Ôn tập" ? "Ôn tập ngay" : action.label}
                    </ScheduleActionLink>}
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </section>
      <p className={cn(workspaceMeta, "flex items-start gap-2")}>
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />Lịch ôn tập được cập nhật theo kết quả học tập và độ ghi nhớ của bạn.
      </p>
    </div>
  );
}
