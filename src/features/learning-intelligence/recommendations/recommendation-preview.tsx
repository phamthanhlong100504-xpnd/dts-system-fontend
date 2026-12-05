"use client";

import Link from "next/link";
import Image from "next/image";
import { learningStyles as simulationStyles } from "@/features/simulations/components/learning-ui";
import {
  ArrowRight, BookOpen, CheckCircle2, ClipboardList, Clock3, Info, Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ResumePracticeCard, type ResumePracticeProps } from "../practice-result/resume-practice-card";
import { matchesLearningScope } from "../practice-result/practice-result";
import { learningProfileHref } from "../profile/profile-navigation";
import { learningIcon, workspaceInset, learningLink, workspaceCard, learningType, workspaceSpacing } from "../workspace/learning-presentation";
import type { LearningScope } from "../workspace/workspace-scope";
import {
  isProposalExpired, isRecommendationContentValid, matchesRecommendation, recommendationGoalLabels,
  recommendationId, type PracticeProposal, type RecommendationPreview, type RecommendationRequest,
} from "./practice-recommendation";

export type RecommendationNotice =
  | "unavailable" | "cold-start" | "failed" | "unsupported" | "not-ready" | "insufficient"
  | "expired" | "cancelled" | "preparing" | "unconfirmed" | "consumed";

type RecommendationState =
  | { kind: "loading" }
  | { kind: RecommendationNotice; onRetry?: () => void }
  | { kind: "preview"; preview: RecommendationPreview; releaseId: string; onPrepare?: () => void }
  | { kind: "proposal"; proposal: PracticeProposal; releaseId: string; now: number;
      onStart?: () => void; onResume?: (executionId: string) => void; onRefresh?: () => void };

const notices: Record<RecommendationNotice, { title: string; detail: string; action?: string }> = {
  "cold-start": { title: "Chưa đủ dữ liệu cá nhân hóa", detail: "Bạn có thể luyện một bài ngắn để hệ thống có thêm dữ liệu đề xuất.", action: "Xem bài luyện đầu tiên" },
  unavailable: { title: "Bài luyện đề xuất hiện chưa khả dụng", detail: "Bạn có thể tiếp tục ôn luyện theo nội dung hiện có." },
  failed: { title: "Chưa thể tải bài luyện", detail: "Thử tải lại đề xuất của nội dung đang học.", action: "Thử lại" },
  unsupported: { title: "Hạng đang chọn chưa có luyện mô phỏng", detail: "Bạn có thể tiếp tục ôn luyện lý thuyết theo hạng đang học." },
  "not-ready": { title: "Ngân hàng tình huống chưa sẵn sàng", detail: "Bạn có thể tiếp tục ôn luyện các nội dung đã có." },
  insufficient: { title: "Chưa có bài luyện phù hợp", detail: "Chưa có đủ nội dung phù hợp với phạm vi và mục tiêu đang chọn." },
  expired: { title: "Bài luyện đã hết hiệu lực", detail: "Xem đề xuất mới cho nội dung đang học.", action: "Xem đề xuất mới" },
  cancelled: { title: "Bài luyện đã được hủy", detail: "Xem đề xuất mới cho nội dung đang học.", action: "Xem đề xuất mới" },
  preparing: { title: "Đang chuẩn bị bài luyện", detail: "Phiên luyện đang được xác nhận." },
  unconfirmed: { title: "Chưa thể xác nhận phiên luyện", detail: "Kiểm tra lại phiên vừa yêu cầu trước khi bắt đầu.", action: "Kiểm tra lại" },
  consumed: { title: "Bài luyện đã được sử dụng", detail: "Bạn có thể tiếp tục phiên đã có nếu phiên đó còn khả dụng." },
};

const actionClass = simulationStyles.primary;
const symbolClass = cn(learningIcon, "size-9");

function RecommendationStatus({ notice, onAction, actionLabel }: {
  notice: RecommendationNotice;
  onAction?: () => void;
  actionLabel?: string;
}) {
  const { title, detail, action } = notices[notice];
  const Icon = notice === "consumed" ? CheckCircle2 :
    notice === "expired" || notice === "preparing" ? Clock3 : Info;
  const label = actionLabel ?? action;

  return (
    <section className={cn(workspaceCard, "mx-auto max-w-2xl space-y-3 py-7 text-center sm:py-9")}>
      <div className="space-y-2" role={notice === "preparing" ? "status" : undefined}>
        <span className={symbolClass}><Icon className="size-4" strokeWidth={1.7} aria-hidden="true" /></span>
        <h2 className={learningType.sectionTitle}>{title}</h2>
        <p className={learningType.body}>{detail}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {onAction && label && <Button className={actionClass} onClick={onAction}>{label}</Button>}
        <Button asChild variant="outline" className="min-h-10">
          <Link href="/practice">Về ôn luyện</Link>
        </Button>
      </div>
    </section>
  );
}

function optionalCount(value?: number) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

export function RecommendationPreviewView({ scope, request, state, resume }: {
  scope: LearningScope;
  request: RecommendationRequest | null;
  state: RecommendationState;
  resume?: ResumePracticeProps;
}) {
  if (resume && resume.state.status !== "none" &&
      (!("scope" in resume.state) || matchesLearningScope(resume.state.scope, scope))) {
    return <ResumePracticeCard scope={scope} {...resume} />;
  }

  if (state.kind === "loading") {
    return <div className={cn(workspaceCard, "space-y-3")} role="status">
      <span className="sr-only">Đang tải bài luyện đề xuất</span>
      <Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-3/4" />
    </div>;
  }
  if (state.kind !== "preview" && state.kind !== "proposal") {
    return <RecommendationStatus notice={state.kind} onAction={state.onRetry} />;
  }

  const proposal = state.kind === "proposal" ? state.proposal : null;
  const preview = state.kind === "preview" ? state.preview : state.proposal.preview;
  if (!request || !matchesRecommendation(preview, { scope, request, releaseId: state.releaseId }) ||
    (proposal && !recommendationId(proposal.id))) {
    return <RecommendationStatus notice="unavailable" />;
  }

  if (state.kind === "proposal") {
    const validity = state.proposal.validity;
    if (validity.status === "cancelled" || validity.status === "expired" || isProposalExpired(state.proposal, state.now)) {
      return <RecommendationStatus
        notice={validity.status === "cancelled" ? "cancelled" : "expired"}
        onAction={state.onRefresh}
      />;
    }
    if (validity.status === "consumed") {
      const id = recommendationId(validity.executionId);
      const { onResume } = state;
      return <RecommendationStatus notice="consumed"
        onAction={id && onResume ? () => onResume(id) : undefined}
        actionLabel="Tiếp tục luyện" />;
    }
  }

  if (!isRecommendationContentValid(preview)) return <RecommendationStatus notice="insufficient" />;

  const action = state.kind === "preview" ? state.onPrepare : state.onStart;
  const duration = optionalCount(preview.durationMinutes);
  const shortfall = optionalCount(preview.shortfall);
  const simulation = preview.domain === "simulation";
  const unit = simulation ? "tình huống" : "câu hỏi";
  const Icon = simulation ? Video : ClipboardList;
  const validity = proposal?.validity;
  const expiresAt = validity?.status === "ready" ? new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(validity.expiresAt)) : null;

  return (
    <div className={workspaceSpacing}>
      <section className={cn(workspaceCard, "space-y-4")}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className={symbolClass}><Icon className="size-4" strokeWidth={1.7} aria-hidden="true" /></span>
            <div className="min-w-0 space-y-1.5">
              <p className={learningType.label}>{recommendationGoalLabels[preview.goal]}</p>
              <h2 className={cn(learningType.sectionTitle, "break-words")}>{preview.title}</h2>
              {preview.description && <p className={learningType.body}>{preview.description}</p>}
              <p className={cn(learningType.body, "flex flex-wrap gap-x-4 gap-y-1")}>
                <span>{preview.itemCount} {unit}</span>
                {duration && <span>Khoảng {duration} phút</span>}
                {expiresAt && <span>Có hiệu lực đến {expiresAt}</span>}
              </p>
            </div>
          </div>
          {action && (
            <Button type="button" className={actionClass} onClick={action}>
              {state.kind === "preview" ? "Chuẩn bị bài luyện" : "Bắt đầu luyện"}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
        <div className={cn(learningType.body, "space-y-1 border-t border-[#e1e5ed] pt-3 dark:border-border")}>
          <p className="flex items-start gap-2">
            <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
            Đây là bài luyện cá nhân hóa, khác với đề thi sát hạch.
          </p>
          {shortfall && <p>Đề xuất còn thiếu {shortfall} {unit} so với số lượng yêu cầu.</p>}
        </div>
      </section>

      <div className={cn("grid gap-4 sm:gap-5", simulation
        ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
        : "lg:grid-cols-2")}>
        <section className={cn(workspaceCard, "min-w-0 space-y-3")}>
          <h2 className={learningType.sectionTitle}>{simulation ? "Danh sách tình huống" : "Nội dung bài luyện"}</h2>
          {preview.domain === "simulation" ? (
            <ol className="divide-y divide-[#e1e5ed] dark:divide-border">
              {preview.scenarios.map((item, index) => (
                <li key={item.id} className="flex min-w-0 items-center gap-3 py-3">
                  <span className={cn(learningType.label, "tabular-nums")}>{String(index + 1).padStart(2, "0")}</span>
                  {item.thumbnailUrl ? <Image src={item.thumbnailUrl} alt="" width={96} height={54} unoptimized
                    className="aspect-video w-24 shrink-0 rounded-lg object-cover" /> :
                    <span className={symbolClass}><Video className="size-4" strokeWidth={1.7} aria-hidden="true" /></span>}
                  <div className="min-w-0">
                    <p className={cn(learningType.itemTitle, "break-words")}>{item.title}</p>
                    {optionalCount(item.durationSeconds) && <p className={learningType.body}>{item.durationSeconds} giây</p>}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <ul className="space-y-3">
              {preview.groups.map(({ goal, count }) => (
                <li key={goal} className={cn(workspaceInset, "space-y-2 p-3")}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className={learningType.itemTitle}>{recommendationGoalLabels[goal]}</span>
                    <span className={learningType.body}>{count} câu</span>
                  </div>
                  <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-[#e2e8f6] dark:bg-background">
                    <span className="block h-full rounded-full bg-[#0758d9]" style={{ width: `${100 * count / preview.itemCount}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className={cn("min-w-0", workspaceSpacing)}>
          <section className={cn(workspaceCard, "space-y-3")}>
            <h2 className={learningType.sectionTitle}>Vì sao bài luyện này được đề xuất?</h2>
            {preview.reasons.length ? (
              <ul className="space-y-2">
                {[...new Set(preview.reasons)].map((reason) => (
                  <li key={reason} className={cn(workspaceInset, learningType.body, "flex items-center gap-2 p-2.5")}>
                    <BookOpen className="size-3.5 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                    {recommendationGoalLabels[reason]}
                  </li>
                ))}
              </ul>
            ) : <p className={learningType.body}>Chưa có giải thích cho đề xuất này.</p>}
            <Link href={learningProfileHref(scope.domain)} className={learningLink}>
              Xem hồ sơ năng lực <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </section>
          {simulation && (
            <section className={cn(workspaceCard, "space-y-2")}>
              <h2 className={learningType.itemTitle}>Lưu ý khi luyện</h2>
              <p className={learningType.body}>Luyện lần lượt các tình huống theo thứ tự trong danh sách.</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
