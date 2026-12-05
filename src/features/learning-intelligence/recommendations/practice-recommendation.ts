import type { LearningScope } from "../workspace/workspace-scope";

export const recommendationGoalLabels = {
  EXPLORATION: "Khám phá kiến thức",
  REINFORCEMENT: "Củng cố kỹ năng",
  REVIEW: "Ôn lại kỹ năng",
  REVIEW_DUE: "Ôn tập đến hạn",
  MIXED_CHECK: "Ôn tập tổng hợp",
} as const;

export type RecommendationGoal = keyof typeof recommendationGoalLabels;
export type RecommendationTarget = { kind: "skill" | "plan-item" | "review"; id: string };
export type RecommendationRequest = { goal?: RecommendationGoal; target?: RecommendationTarget };

export type RecommendationContext = {
  scope: LearningScope;
  request: RecommendationRequest;
  releaseId: string;
};

type ScenarioPreview = { id: string; title: string; durationSeconds?: number; thumbnailUrl?: string };

// Presentation data. Transport adapters select these fields from the verified DTO.
export type RecommendationPreview = {
  context: RecommendationContext;
  goal: RecommendationGoal;
  title: string;
  description?: string;
  itemCount: number;
  durationMinutes?: number;
  shortfall?: number;
  reasons: readonly RecommendationGoal[];
} & (
  | { domain: "theory"; groups: readonly { goal: RecommendationGoal; count: number }[] }
  | { domain: "simulation"; scenarios: readonly ScenarioPreview[] }
);

export type PracticeProposal = {
  id: string;
  preview: RecommendationPreview;
  validity:
    | { status: "ready"; expiresAt: string }
    | { status: "consumed"; executionId?: string }
    | { status: "expired" | "cancelled" };
};

export function recommendationId(value: string | null | undefined) {
  return value && /^[A-Za-z0-9_:-][A-Za-z0-9_.:-]{0,127}$/.test(value) ? value : null;
}

function sameScope(a: LearningScope, b: LearningScope) {
  return a.userId === b.userId && a.licenseClass === b.licenseClass && a.domain === b.domain;
}

export function matchesRecommendation(preview: RecommendationPreview, current: RecommendationContext) {
  const { context } = preview;
  return Boolean(current.releaseId) && context.releaseId === current.releaseId &&
    sameScope(context.scope, current.scope) && preview.domain === current.scope.domain &&
    context.request.goal === current.request.goal &&
    (!current.request.goal || preview.goal === current.request.goal) &&
    context.request.target?.kind === current.request.target?.kind &&
    context.request.target?.id === current.request.target?.id;
}

export function isRecommendationContentValid(preview: RecommendationPreview) {
  if (!Number.isSafeInteger(preview.itemCount) || preview.itemCount <= 0) return false;
  if (preview.domain === "simulation") {
    return preview.scenarios.length === preview.itemCount &&
      preview.scenarios.every(({ id, title }) => recommendationId(id) && title.trim()) &&
      new Set(preview.scenarios.map(({ id }) => id)).size === preview.itemCount;
  }
  const counts = preview.groups.map(({ count }) => count);
  return new Set(preview.groups.map(({ goal }) => goal)).size === counts.length &&
    counts.every((count) => Number.isSafeInteger(count) && count > 0) &&
    counts.reduce((sum, count) => sum + count, 0) === preview.itemCount;
}

export function isProposalExpired(proposal: PracticeProposal, now: number) {
  if (proposal.validity.status !== "ready") return false;
  const expiresAt = Date.parse(proposal.validity.expiresAt);
  return !Number.isFinite(expiresAt) || expiresAt <= now;
}
