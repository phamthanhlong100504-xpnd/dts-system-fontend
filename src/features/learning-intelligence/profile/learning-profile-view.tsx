"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, ChartNoAxesColumn, ChevronRight, Search, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { learningStyles as simulationStyles } from "@/features/simulations/components/learning-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { learningAccent, learningType, workspaceCard, workspaceIcon, workspaceInset, workspaceMeta, workspaceProgress, workspaceSpacing } from "../workspace/learning-presentation";
import type { LearningScope } from "../workspace/workspace-scope";
import { AssessmentBreakdown, SimulationBreakdowns } from "./assessment-breakdown";
import {
  assessedEstimate, assessmentLabels, confidenceLabels, coverageRatio, matchesProfileScope,
  observedSimulationAverage, trendLabels, validBreakdown,
  type AssessmentStatus, type Coverage, type LearningProfileState, type ProfileSnapshot, type SkillAssessment,
} from "./learning-profile";
import { recommendationHref } from "../recommendations/recommendation-navigation";
import { recommendationId } from "../recommendations/practice-recommendation";
import { learningProfileHref, selectProfileSkills, type ProfileFilters } from "./profile-navigation";

const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 1 });
const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const statuses = ["NEEDS_REINFORCEMENT", "ON_TRACK", "INSUFFICIENT_DATA", "NOT_STARTED"] as const satisfies readonly AssessmentStatus[];
const profilePanel = workspaceCard;
const description = cn(simulationStyles.body, "dark:text-muted-foreground");
const summaryDivider = "border-t border-[#e1e5ed] pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5 dark:border-border";
const skillColumns = "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]";
const statusStyles: Record<AssessmentStatus, string> = {
  NOT_STARTED: "text-muted-foreground",
  INSUFFICIENT_DATA: "text-muted-foreground",
  NEEDS_REINFORCEMENT: "text-red-700 dark:text-red-300",
  ON_TRACK: learningAccent,
};

function Metric({ label, children, className }: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <dt className={workspaceMeta}>{label}</dt>
      <dd className="text-[18px] font-bold tabular-nums text-foreground">{children}</dd>
    </div>
  );
}

function CoverageSummary({ value, unit }: { value?: Coverage; unit: string }) {
  const ratio = coverageRatio(value);
  if (ratio === null || !value) return "—";
  return (
    <>
      <span>{value.practiced}/{value.available} {unit}</span>
      <span className={cn(learningType.label, "ml-2")}>{percent.format(ratio)}</span>
      <progress
        aria-label="Phạm vi đã luyện"
        className={cn(workspaceProgress, "mt-2")}
        value={value.practiced}
        max={value.available}
      />
    </>
  );
}

function AssessmentBadge({ status }: { status: AssessmentStatus }) {
  return <span className={cn("text-[14px] font-semibold", statusStyles[status])}>{assessmentLabels[status]}</span>;
}

function StatusCounts({ counts }: { counts?: ProfileSnapshot["statusCounts"] }) {
  return (
    <div className={cn(summaryDivider, "space-y-2.5")}>
      <h3 className={cn(learningType.body, "font-semibold text-foreground")}>Trạng thái đánh giá kỹ năng</h3>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        {statuses.map((status) => (
          <div key={status} className="flex min-w-0 flex-col-reverse gap-0.5">
            <dt className={cn("text-[12px] leading-5", counts ? statusStyles[status] : "text-muted-foreground")}>
              {assessmentLabels[status]}
            </dt>
            <dd className={cn("text-[18px] leading-tight font-semibold tabular-nums", counts ? statusStyles[status] : "text-muted-foreground")}>
              {counts?.[status] ?? "—"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function LearningProfileView({ scope, filters, skillId, state }: {
  scope: LearningScope;
  filters: ProfileFilters;
  skillId?: string;
  state: LearningProfileState;
}) {
  const snapshot = state.status === "ready" && matchesProfileScope(state.snapshot, scope)
    ? state.snapshot
    : undefined;
  const simulation = scope.domain === "simulation";
  const unit = simulation ? "tình huống" : "câu hỏi";

  if (!snapshot && state.status !== "unavailable") {
    const message = {
      loading: "Đang tải hồ sơ năng lực…",
      empty: "Chưa có dữ liệu đánh giá cho hạng đang chọn.",
      stale: "Hồ sơ đang chờ cập nhật.",
      rebuilding: "Hồ sơ năng lực đang được tính lại.",
      failed: "Không tải được hồ sơ năng lực.",
      ready: "Hồ sơ trả về không khớp với phạm vi đang học.",
    }[state.status];

    return (
      <div className={cn(profilePanel, learningType.body)} role="status">
        <p>{message}</p>
        {state.status === "failed" && state.retry && (
          <Button type="button" variant="outline" className="mt-3" onClick={state.retry}>Thử lại</Button>
        )}
      </div>
    );
  }

  if (skillId !== undefined) {
    const skill = snapshot?.skills.find(({ id }) => id === skillId);
    if (!skill) {
      return (
        <section className={cn(profilePanel, "space-y-2")}>
          <h2 className={learningType.sectionTitle}>Chi tiết kỹ năng</h2>
          <p className={learningType.body}>
            {snapshot?.skillsComplete
              ? "Kỹ năng này không có trong hồ sơ của hạng và nội dung đang chọn."
              : "Chưa có dữ liệu để xác nhận chi tiết kỹ năng này."}
          </p>
        </section>
      );
    }
    const id = recommendationId(skill.id);
    const goal = skill.status === "NEEDS_REINFORCEMENT" && assessedEstimate(skill) !== null
      ? "REINFORCEMENT"
      : skill.status === "NOT_STARTED" || skill.status === "INSUFFICIENT_DATA" ? "EXPLORATION" : undefined;
    const recommendation = id && goal ? recommendationHref(scope.domain, {
      request: { goal, target: { kind: "skill", id } },
      origin: { kind: "profile", skillId: id, filters },
    }) : undefined;
    return <LearningSkillDetail skill={skill} simulation={simulation} unit={unit} licenseClass={scope.licenseClass} recommendation={recommendation} />;
  }

  const average = observedSimulationAverage(snapshot?.simulation);

  return (
    <div className={workspaceSpacing}>
      <section className={cn(profilePanel, "space-y-4")}>
        <h2 className={learningType.sectionTitle}>Tổng quan năng lực</h2>
        <div className={cn("grid gap-4 lg:gap-5", simulation
          ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
          : "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]")}>
          <dl className={cn("grid gap-3", simulation && "sm:grid-cols-2")}>
            <Metric label={simulation ? "Phạm vi tình huống đã luyện" : "Phạm vi kiến thức đã luyện"}>
              <CoverageSummary value={snapshot?.coverage} unit={unit} />
            </Metric>
            {simulation && (
              <Metric label="Điểm luyện trung bình" className="sm:border-l sm:border-[#e1e5ed] sm:pl-4 dark:sm:border-border">
                {average === null ? "—" : `${decimal.format(average)}/5 điểm`}
              </Metric>
            )}
          </dl>
          <StatusCounts counts={snapshot?.statusCounts} />
        </div>
      </section>

      {simulation && <SimulationBreakdowns metrics={snapshot?.simulation} />}

      <section className={cn(profilePanel, "space-y-3")}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className={learningType.sectionTitle}>Đánh giá theo kỹ năng</h2>
            <p className={description}>{simulation
              ? "Theo dõi kết quả luyện tập theo từng kỹ năng nhận diện nguy hiểm."
              : "Theo dõi mức độ nắm vững kiến thức theo từng kỹ năng."}</p>
          </div>
          {snapshot?.skills.length ? <Link className={simulationStyles.primary} href={recommendationHref(scope.domain)}>
            Xem bài luyện đề xuất <ArrowRight className="size-4" aria-hidden="true" />
          </Link> : null}
        </div>
        {snapshot ? (
          <SkillAssessments snapshot={snapshot} filters={filters} />
        ) : (
          <p className={cn(workspaceInset, learningType.body, "p-3.5")}>
            Hồ sơ năng lực hiện chưa khả dụng.
          </p>
        )}
      </section>
    </div>
  );
}

function SkillAssessments({ snapshot, filters }: { snapshot: ProfileSnapshot; filters: ProfileFilters }) {
  const router = useRouter();
  const { domain } = snapshot.scope;
  const simulation = domain === "simulation";
  const skills = snapshot.skillsComplete ? selectProfileSkills(snapshot.skills, filters) : snapshot.skills;

  return (
    <>
      {snapshot.skillsComplete && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <nav aria-label="Lọc kỹ năng theo trạng thái" className="flex flex-wrap items-center gap-1">
            {(["all", ...statuses] as const).map((status) => (
              <Link key={status} href={learningProfileHref(domain, { ...filters, status })} scroll={false}
                aria-current={filters.status === status ? "page" : undefined}
                className={cn(workspaceMeta, "rounded-lg px-2.5 py-2 no-underline hover:bg-muted focus-visible:outline-2 focus-visible:outline-[#0758d9]",
                  filters.status === status && [learningAccent, "bg-[#eef2ff] font-semibold dark:bg-muted"])}>
                {status === "all" ? "Tất cả" : assessmentLabels[status]}
              </Link>
            ))}
          </nav>
          <form key={learningProfileHref(domain, filters)} className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const query = String(form.get("q") ?? "").trim().slice(0, 100);
              const sort = form.get("sort") === "name" ? "name" : "priority";
              router.push(learningProfileHref(domain, { ...filters, query, sort }), { scroll: false });
            }}>
            <label className="relative min-w-0">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
              <Input aria-label="Tìm theo tên kỹ năng" name="q" defaultValue={filters.query} maxLength={100}
                placeholder="Tìm tên kỹ năng…" className="w-44 pl-8 text-[13.5px]" />
            </label>
            <select aria-label="Sắp xếp" name="sort" defaultValue={filters.sort} className="min-h-9 max-w-full rounded-lg border bg-background px-2 text-[13.5px]">
              <option value="priority">Ưu tiên củng cố</option>
              <option value="name">Theo tên kỹ năng</option>
            </select>
            <Button type="submit" variant="outline" size="sm">Lọc</Button>
          </form>
        </div>
      )}
      {skills.length ? (
        <div className="overflow-hidden rounded-[11px] border border-[#e1e5ed] dark:border-border">
          <div aria-hidden="true" className={cn(learningType.body, skillColumns, "hidden gap-3 bg-[#eef2f9]/65 px-3.5 py-2.5 font-medium lg:grid dark:bg-muted/30")}>
            <span>Kỹ năng</span>
            <span>Đã luyện</span>
            <span>{simulation ? "Điểm luyện trung bình" : "Mức độ nắm vững"}</span>
            <span>Đánh giá</span>
          </div>
          <ul className="divide-y divide-[#e1e5ed] dark:divide-border">
            {skills.map((skill) => {
              const ratio = coverageRatio(skill.coverage);
              const estimate = assessedEstimate(skill);
              const average = observedSimulationAverage(skill.simulation);
              return (
                <li key={skill.id}>
                  <Link href={learningProfileHref(domain, filters, skill.id)}
                    className={cn(skillColumns, "grid grid-cols-1 items-center gap-2 px-3.5 py-3 no-underline hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-[#0758d9] focus-visible:-outline-offset-2 lg:gap-3")}>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={workspaceIcon}><ChartNoAxesColumn className="size-3.5" aria-hidden="true" /></span>
                      <span className="min-w-0 break-words">
                        <span className={cn(learningType.itemTitle, "block")}>{skill.name}</span>
                        {(skill.confidence || skill.trend) && <span className={workspaceMeta}>
                          {[skill.confidence && confidenceLabels[skill.confidence], skill.trend && trendLabels[skill.trend]].filter(Boolean).join(" · ")}
                        </span>}
                      </span>
                    </span>
                    <span className={cn(learningType.body, "tabular-nums")}>
                      <span className="lg:sr-only">Đã luyện </span>
                      {ratio === null || !skill.coverage ? "—" : `${skill.coverage.practiced}/${skill.coverage.available}`}
                    </span>
                    <span className={cn(learningType.body, "tabular-nums")}>
                      <span className="lg:sr-only">{simulation ? "Điểm luyện trung bình " : "Mức độ nắm vững "}</span>
                      {simulation
                        ? (average === null ? "—" : `${decimal.format(average)}/5`)
                        : (estimate === null ? "—" : percent.format(estimate))}
                    </span>
                    <span className="flex items-center justify-between gap-1.5">
                      <AssessmentBadge status={skill.status} />
                      <ChevronRight className={cn(learningAccent, "size-4")} aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : <p className={cn(workspaceInset, learningType.body, "p-3.5")}>
        {snapshot.skills.length ? "Không tìm thấy kỹ năng phù hợp." : "Chưa có kỹ năng trong hồ sơ này."}
      </p>}
    </>
  );
}

function LearningSkillDetail({ skill, simulation, unit, licenseClass, recommendation }: {
  skill: SkillAssessment;
  simulation: boolean;
  unit: string;
  licenseClass: string;
  recommendation?: string;
}) {
  const estimate = assessedEstimate(skill);
  const average = observedSimulationAverage(skill.simulation);
  const theory = skill.theory;
  const answers = theory && validBreakdown(theory, ["correct", "incorrect"], theory.windowId, theory.total) ? theory : null;

  return (
    <div className={workspaceSpacing}>
      <section className={cn(profilePanel, "flex flex-wrap items-start justify-between gap-3")}>
        <div className="flex min-w-0 items-start gap-[0.5cm]">
          <span className={workspaceIcon}><Target className="size-4" aria-hidden="true" /></span>
          <div className="min-w-0 space-y-1">
            <p className={workspaceMeta}>Hạng {licenseClass} · {simulation ? "Mô phỏng" : "Lý thuyết"}</p>
            <h2 className={cn(learningType.sectionTitle, "break-words")}>{skill.name}</h2>
            {skill.description && <p className={description}>{skill.description}</p>}
          </div>
        </div>
        <div>
          <AssessmentBadge status={skill.status} />
          {skill.confidence && <p className={learningType.body}>{confidenceLabels[skill.confidence]}</p>}
        </div>
      </section>
      <section className={cn(profilePanel, "space-y-4")}>
        <h3 className={learningType.sectionTitle}>Tổng quan kỹ năng</h3>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Phạm vi đã luyện"><CoverageSummary value={skill.coverage} unit={unit} /></Metric>
          <Metric label={simulation ? "Năng lực ước tính" : "Mức độ nắm vững"}>
            {estimate === null ? "—" : percent.format(estimate)}
          </Metric>
          <Metric label={simulation ? "Điểm luyện trung bình" : "Lượt trả lời hợp lệ"}>
            {simulation ? (average === null ? "—" : `${decimal.format(average)}/5 điểm`) : answers?.total ?? "—"}
          </Metric>
          <Metric label="Xu hướng">{skill.trend ? trendLabels[skill.trend] : "—"}</Metric>
        </dl>
      </section>
      {simulation && <SimulationBreakdowns metrics={skill.simulation} />}
      {(recommendation || (!simulation && answers)) && <div className={cn("grid gap-4", !simulation && answers && recommendation && "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]")}>
        {!simulation && answers && (
          <AssessmentBreakdown title="Kết quả trả lời" description="Thống kê các lượt trả lời hợp lệ của kỹ năng này."
            kind="donut" total={answers.total} centerLabel="lượt trả lời" items={[
              { label: "Trả lời đúng", count: answers.counts.correct, color: "#0758d9" },
              { label: "Trả lời sai", count: answers.counts.incorrect, color: "#b75f65" },
            ]} />
        )}
        {recommendation && (
          <section className={cn(profilePanel, "flex flex-wrap items-start justify-between gap-4", !simulation && "flex-col")}>
            <div className="flex items-start gap-3">
              <span className={workspaceIcon}><BookOpen className="size-4" aria-hidden="true" /></span>
              <div className="space-y-1">
                <p className={cn(workspaceMeta, learningAccent)}>Bài luyện đề xuất</p>
                <h3 className={learningType.sectionTitle}>{skill.status === "NEEDS_REINFORCEMENT" ? "Củng cố kỹ năng này" : "Khám phá kỹ năng này"}</h3>
                <p className={workspaceMeta}>{skill.name}</p>
              </div>
            </div>
            <div className={cn(workspaceInset, "w-full px-3 py-2.5", simulation && "hidden")}>
              <p className={cn(workspaceMeta, "font-semibold")}>Vì sao có bài luyện này?</p>
              <p className={workspaceMeta}>{skill.status === "NEEDS_REINFORCEMENT"
                ? "Kết quả luyện tập cho thấy bạn nên củng cố kỹ năng này." : "Luyện thêm giúp bổ sung dữ liệu đánh giá kỹ năng."}</p>
            </div>
            <Link href={recommendation} className={cn(simulationStyles.primary, !simulation && "w-full")}>
              Xem bài luyện đề xuất <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </section>
        )}
      </div>}
    </div>
  );
}
