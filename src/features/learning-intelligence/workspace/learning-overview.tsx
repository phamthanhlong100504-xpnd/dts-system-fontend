"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, BookOpen, CalendarCheck, CalendarDays, ChartNoAxesColumn, Check, Clock3, ListChecks, Play, Target, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { learningStyles as simulationStyles } from "@/features/simulations/components/learning-ui";
import { assessmentLabels, coverageRatio, observedSimulationAverage, type LearningProfileState, type ProfileSnapshot } from "../profile/learning-profile";
import { recommendationHref } from "../recommendations/recommendation-navigation";
import { reviewGroups, studyActivityAction, studyPlanTotals, type ScheduleCapabilities, type ScheduleScope, type StudyActivity } from "../study-schedule/study-schedule";
import type { StudyScheduleSource } from "../study-schedule/study-schedule-source";
import { useStudySchedule } from "../study-schedule/use-study-schedule";
import { LearningGoalDialog } from "./learning-goal-dialog";
import { learningWorkspaceHref, type LearningSection } from "./learning-navigation";
import { learningAccent, learningLink } from "./learning-presentation";
import type { LearningDomain } from "./workspace-scope";

export type LearningOverviewData = {
  activity: { title: string; total: number; completed?: number; minutes: number };
  profile: ProfileSnapshot;
};

const cardSpacing = "gap-y-[0.8cm]";
const columns = "grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-x-5";
const panel = cn(simulationStyles.card, "p-[var(--overview-padding)] dark:border-border dark:bg-card");
const overviewColumn = cn(panel, "grid grid-rows-[auto_1fr_auto] gap-y-[0.5cm] lg:row-span-3 lg:grid-rows-subgrid");
const inset = cn(simulationStyles.inset, "dark:border-border dark:bg-muted/25");
const cardTitle = "text-[18px] font-bold leading-6 text-[#172335] dark:text-foreground";
const rowTitle = cn(simulationStyles.itemHeading, "dark:text-foreground");
const body = cn(simulationStyles.body, "dark:text-muted-foreground");
const metadata = "text-[13.5px] font-medium leading-5 text-[#475467] dark:text-muted-foreground";
const actionType = "text-[14.5px] font-semibold leading-5";
const textAction = cn(learningLink, actionType, "hover:bg-transparent hover:underline hover:underline-offset-4");
const resumeLabel = cn("text-[12.5px] font-bold uppercase leading-5 tracking-[0.04em]", learningAccent);
const resumeTitle = "text-[15.5px] font-bold leading-6 text-[#101828] dark:text-foreground";
const resumeProgressText = "text-[12.5px] font-semibold leading-5 text-[#344054] dark:text-muted-foreground";
const iconBox = "inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#e9edff] text-[#0758d9] dark:bg-[#a3c7ff]/10 dark:text-[#a3c7ff]";
const subIcon = cn(iconBox, "size-8 rounded-lg");
const progressStyle = cn(simulationStyles.progressTrack, "block w-full appearance-none [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-[#2f6eea] [&::-moz-progress-bar]:bg-[#2f6eea] dark:bg-muted");
const numberFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

function SectionLink({ href, children, centered }: { href: string; children: React.ReactNode; centered?: boolean }) {
  return (
    <Link href={href} className={cn(textAction, "w-fit", centered && "justify-self-center")}>
      {children} <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}

function PlanActivity({ item, capability }: { item: StudyActivity; capability: ScheduleCapabilities }) {
  const Icon = item.status === "completed" ? Check : item.status === "active" ? Play : item.domain === "simulation" ? Video : BookOpen;
  const action = studyActivityAction(item, capability);

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-[0.5cm] gap-y-2 py-4">
      <div className="flex min-w-0 items-center gap-[0.5cm]">
        <span className={subIcon}><Icon className="size-3.5" strokeWidth={1.7} aria-hidden="true" /></span>
        <div className="space-y-1">
          <p className={rowTitle}>{item.title}</p>
          <p className={metadata}>
            {item.domain === "simulation" ? "Mô phỏng" : "Lý thuyết"} · {item.estimatedMinutes} phút dự kiến
          </p>
        </div>
      </div>
      {action ? (
        <Link href={action.href} className={cn(textAction, "min-h-8")}>{action.label}</Link>
      ) : (
        <span className={item.status === "active" ? cn(actionType, learningAccent) : metadata}>
          {item.status === "active" ? "Đang luyện" : item.status === "completed" ? "Hoàn thành" : "Chưa bắt đầu"}
        </span>
      )}
    </li>
  );
}

function ProgressTile({ title, summary, progressLabel, value, max }: {
  title: string;
  summary: ReactNode;
  progressLabel: string;
  value: number;
  max: number;
}) {
  return (
    <div className={cn(inset, "grid gap-1 p-[var(--overview-tile-padding)]")}>
      <p className={metadata}>{title}</p>
      <p className={cn(metadata, "flex flex-wrap justify-between gap-x-2 tabular-nums")}>{summary}</p>
      <progress aria-label={progressLabel} className={cn(progressStyle, "mt-1")} value={value} max={max} />
    </div>
  );
}

function ProfileSummary({ profile, simulation, status }: {
  profile?: ProfileSnapshot;
  simulation: boolean;
  status?: LearningProfileState["status"];
}) {
  const coverage = profile?.coverage;
  const ratio = coverageRatio(coverage);
  const average = observedSimulationAverage(profile?.simulation);

  if (!profile && status !== "empty") {
    const message = status === "loading" ? "Đang tải hồ sơ năng lực…"
      : status === "stale" || status === "rebuilding" ? "Hồ sơ đang chờ cập nhật."
      : status === "failed" ? "Không tải được hồ sơ năng lực." : "Hồ sơ năng lực hiện chưa khả dụng.";
    return <p className={cn(body, inset, "grow p-3.5")}>{message}</p>;
  }
  if (!profile || (!profile.skills.length && ratio === null)) {
    return (
      <div className={cn("grid place-items-center px-4 py-5 text-center", !simulation && inset)}>
        <div className="space-y-1">
          <span className={cn(subIcon, "mx-auto")}><ChartNoAxesColumn className="size-4" strokeWidth={1.7} aria-hidden="true" /></span>
          <p className={rowTitle}>Chưa có dữ liệu đánh giá</p>
          <p className={body}>Hồ sơ sẽ được cập nhật khi có đủ kết quả luyện tập.</p>
        </div>
      </div>
    );
  }

  const unit = simulation ? "tình huống" : "câu hỏi";
  return (
    <div className="grow space-y-[0.5cm]">
      {coverage && ratio !== null && <ProgressTile title={`Phạm vi ${unit} đã luyện`} progressLabel="Phạm vi đã luyện"
        value={coverage.practiced} max={coverage.available}
        summary={<><span>{coverage.practiced}/{coverage.available} {unit}</span><span>{numberFormat.format(ratio * 100)}%</span></>} />}
      {average !== null && (
        <div className="flex flex-wrap justify-between gap-2 border-b border-border/60 pb-2">
          <span className={metadata}>Điểm luyện trung bình</span>
          <strong className={cn(metadata, "font-semibold tabular-nums")}>{numberFormat.format(average)}/5 điểm</strong>
        </div>
      )}
      {profile.skills.length > 0 && (
        <div className="space-y-1">
          <p className={metadata}>Đánh giá theo kỹ năng</p>
          <ul className="divide-y divide-border/60">
            {profile.skills.map((skill) => (
              <li key={skill.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-2 py-3.5">
                <span className={rowTitle}>{skill.name}</span>
                <span className={cn(metadata, skill.status === "NEEDS_REINFORCEMENT" && [actionType, "text-[#b42318] dark:text-red-300"],
                  skill.status === "ON_TRACK" && [actionType, learningAccent])}>
                  {assessmentLabels[skill.status]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function LearningOverview({ domain, scope, capability, source, data, profileState, resume, resumeHref }: {
  domain: LearningDomain;
  scope: ScheduleScope;
  capability: ScheduleCapabilities;
  source?: StudyScheduleSource;
  data?: LearningOverviewData;
  profileState?: LearningProfileState;
  resume?: React.ReactNode;
  resumeHref?: string;
}) {
  const simulation = domain === "simulation";
  const ActivityIcon = simulation ? Video : BookOpen;
  const { plan, reviews, phase, changePlan } = useStudySchedule(scope, capability, "plan", source);
  const snapshot = plan.data;
  const today = snapshot?.plan;
  const totals = today ? studyPlanTotals(today.activities) : undefined;
  const reviewSnapshot = reviews.data;
  const due = reviewSnapshot && !reviewSnapshot.unavailableDomains?.includes(domain)
    ? reviewGroups({ ...reviewSnapshot, items: reviewSnapshot.items.filter((item) => item.domain === domain) }, capability)
    : undefined;
  const activity = data?.activity;
  const active = activity?.completed !== undefined;
  const unit = simulation ? "tình huống" : "câu hỏi";
  const linkTo = (section: LearningSection) => learningWorkspaceHref(domain, section);

  return (
    <div className={cn("grid [--overview-padding:1rem] [--overview-tile-padding:1rem] sm:[--overview-padding:1.25rem]", cardSpacing)}>
      {resume}
      <section id="learning-activity" className={cn(panel, "grid scroll-mt-24 gap-y-3", active && "pb-[calc(0.8cm_-_1px)]")}>
        <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="flex min-w-0 items-start gap-[0.5cm]">
            <span className={iconBox}><ActivityIcon className="size-5" strokeWidth={1.7} aria-hidden="true" /></span>
            <div className="grid min-w-0 flex-1 gap-1">
              <p className={resumeLabel}>{active ? "Tiếp tục bài luyện" : activity ? "Bắt đầu học cùng AI" : "Bài luyện đề xuất"}</p>
              <h2 className={resumeTitle}>{activity?.title ?? (simulation ? "Luyện mô phỏng cùng AI" : "Luyện lý thuyết cùng AI")}</h2>
              {!active && (
                <p className={metadata}>{activity
                  ? simulation ? "Làm quen với cách phát hiện nguy hiểm trong các tình huống giao thông." : "Luyện tập để AI hiểu rõ hơn về kiến thức của bạn."
                  : simulation && !capability.simulationReady
                    ? "Ngân hàng tình huống của hạng này chưa sẵn sàng." : "Xem nội dung AI đề xuất theo hạng đang học."}</p>
              )}
              {activity && !active && (
                <p className={cn(metadata, "flex flex-wrap gap-x-4 gap-y-1 pt-1")}>
                  <span className="inline-flex items-center gap-1.5"><ListChecks className="size-3.5" aria-hidden="true" />{activity.total} {unit}</span>
                  <span className="inline-flex items-center gap-1.5"><Clock3 className="size-3.5" aria-hidden="true" />Khoảng {activity.minutes} phút</span>
                </p>
              )}
            </div>
          </div>
          <SectionLink href={resumeHref ?? recommendationHref(domain)}>
            {active ? "Tiếp tục luyện" : activity ? "Xem bài luyện" : "Xem bài luyện đề xuất"}
          </SectionLink>
        </div>
        {active && activity && (
          <div className={cn(columns, "lg:-mx-[calc(var(--overview-padding)_+_1px)]")}>
            <div className="space-y-1.5 pl-[calc(2.5rem_+_0.5cm)] lg:pl-[calc(var(--overview-padding)_+_1px_+_2.5rem_+_0.5cm)] lg:pr-[calc(var(--overview-padding)_+_var(--overview-tile-padding)_+_2px)]">
              <p className={resumeProgressText}>Đã hoàn thành {activity.completed}/{activity.total} {unit}</p>
              <progress aria-label="Tiến độ bài luyện" className={progressStyle} value={activity.completed} max={activity.total} />
            </div>
          </div>
        )}
      </section>

      <div className={cn(columns, cardSpacing, "lg:grid-rows-[auto_1fr_auto] lg:gap-y-[0.5cm]")}>
        <section className={overviewColumn}>
          <div className="flex flex-wrap items-start justify-between gap-x-4">
            <div className="flex items-start gap-[0.5cm]">
              <span className={subIcon}><CalendarDays className="size-4" strokeWidth={1.7} aria-hidden="true" /></span>
              <div className="space-y-1">
                <h2 className={cardTitle}>Kế hoạch hôm nay</h2>
                {snapshot?.goal && <p className={metadata}>Mục tiêu {snapshot.goal.dailyMinutes} phút/ngày</p>}
              </div>
            </div>
            {(snapshot?.goalOptions || snapshot?.goal) && <LearningGoalDialog licenseClass={scope.licenseClass} snapshot={snapshot} presentation="cards" triggerClassName={textAction}
              label={snapshot && !snapshot.goal ? "Thiết lập mục tiêu" : "Điều chỉnh mục tiêu"}
              disabled={phase !== "ready" || plan.isFetching || plan.isError}
              onSave={source ? (goal) => changePlan({ kind: "save-goal", goal }) : undefined} />}
          </div>
          {today && totals ? (
            <div className="grow space-y-2">
              <ProgressTile title="Tiến độ kế hoạch" progressLabel="Tiến độ kế hoạch" value={totals.done} max={Math.max(totals.total, 1)}
                summary={`Đã hoàn thành ${totals.done}/${totals.total} hoạt động`} />
              <ul className="divide-y divide-border/60">
                {today.activities.map((item) => <PlanActivity key={item.id} item={item} capability={capability} />)}
              </ul>
            </div>
          ) : (
            <div className={cn(body, inset, "flex grow items-start gap-[0.5cm] p-3.5")}>
              {snapshot && <span className={subIcon}><Target className="size-4" strokeWidth={1.7} aria-hidden="true" /></span>}
              <div>
                {snapshot && <p className={rowTitle}>Chưa có kế hoạch hôm nay</p>}
                <p>{snapshot ? snapshot.goal ? "Kế hoạch sẽ xuất hiện khi có hoạt động học." : "Chưa có hoạt động học được lên lịch."
                  : source && plan.isPending ? "Đang tải kế hoạch…" : "Kế hoạch học tập hiện chưa khả dụng."}</p>
              </div>
            </div>
          )}
          <div className="grid border-t border-border/60 pt-2">
            <SectionLink href={linkTo("plan")} centered>Xem kế hoạch học tập</SectionLink>
          </div>
        </section>

        <section className={overviewColumn}>
          <h2 className={cn(cardTitle, "flex items-start gap-[0.5cm]")}>
            <span className={subIcon}><ChartNoAxesColumn className="size-4" strokeWidth={1.7} aria-hidden="true" /></span>
            <span className="self-start pt-1">Hồ sơ năng lực</span>
          </h2>
          <ProfileSummary profile={data?.profile ?? (profileState?.status === "ready" ? profileState.snapshot : undefined)}
            simulation={simulation} status={profileState?.status} />
          <div className="grid border-t border-border/60 pt-2">
            <SectionLink href={linkTo("profile")} centered>Xem hồ sơ năng lực</SectionLink>
          </div>
        </section>
      </div>

      <section className={cn(panel, "flex flex-wrap items-center justify-between gap-x-5 gap-y-2")}>
        <div className="flex items-center gap-[0.5cm]">
          <span className={iconBox}><CalendarCheck className="size-5" strokeWidth={1.7} aria-hidden="true" /></span>
          <div className="space-y-1">
            <h2 className={rowTitle}>Ôn tập đến hạn</h2>
            <p className={metadata}>{due ? due.total > 0
              ? `${due.total} mục ${simulation ? "mô phỏng" : "lý thuyết"} cần ôn lại` : "Chưa có nội dung cần ôn lại."
              : source && reviews.isPending ? "Đang tải lịch ôn tập…" : "Lịch ôn tập hiện chưa khả dụng."}</p>
          </div>
        </div>
        {due && due.total > 0 && (
          <ul className={cn(body, "flex flex-wrap gap-x-4 gap-y-1")}>
            {[...due.overdue, ...due.today].slice(0, 2).map(({ id, title }) => <li key={id}>{title}</li>)}
          </ul>
        )}
        <SectionLink href={`${learningWorkspaceHref(domain, "reviews")}&filter=${domain}`}>Xem lịch ôn tập</SectionLink>
      </section>
    </div>
  );
}
