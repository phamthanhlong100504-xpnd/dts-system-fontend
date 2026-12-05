import type { LearningScope } from "../workspace/workspace-scope";

export const assessmentLabels = {
  NOT_STARTED: "Chưa bắt đầu",
  INSUFFICIENT_DATA: "Chưa đủ dữ liệu",
  NEEDS_REINFORCEMENT: "Cần củng cố",
  ON_TRACK: "Đang học tốt",
} as const;

export type AssessmentStatus = keyof typeof assessmentLabels;
type Confidence = "LOW" | "MEDIUM" | "HIGH";

export const confidenceLabels: Record<Confidence, string> = {
  LOW: "Tin cậy thấp",
  MEDIUM: "Tin cậy trung bình",
  HIGH: "Tin cậy cao",
};

export const trendLabels = {
  IMPROVING: "Đang cải thiện",
  STABLE: "Ổn định",
  DECLINING: "Có xu hướng giảm",
  UNKNOWN: "Chưa xác định",
} as const;

export const responseLabels = {
  IN_WINDOW: "Trong vùng chấm điểm",
  EARLY: "Phát hiện quá sớm",
  LATE: "Phát hiện quá muộn",
  NO_RESPONSE: "Không phản ứng",
  UNKNOWN: "Chưa xác định",
} as const;

export type Coverage = { practiced: number; available: number };
export type Breakdown<Key extends string | number> = {
  windowId: string;
  total: number;
  counts: Record<Key, number>;
};

export type SimulationMetrics = {
  windowId: string;
  attempts: number;
  average: number | null;
  scores?: Breakdown<0 | 1 | 2 | 3 | 4 | 5>;
  responses?: Breakdown<keyof typeof responseLabels>;
};

export type SkillAssessment = {
  id: string;
  name: string;
  description?: string;
  status: AssessmentStatus;
  confidence: Confidence | null;
  trend: keyof typeof trendLabels | null;
  estimate: number | null;
  coverage?: Coverage;
  theory?: Breakdown<"correct" | "incorrect">;
  simulation?: SimulationMetrics;
};

// Presentation model shared by the profile and overview.
export type ProfileSnapshot = {
  scope: LearningScope;
  releaseId: string;
  revision: string;
  asOf: string;
  cutoff: string;
  coverage?: Coverage;
  statusCounts?: Record<AssessmentStatus, number>;
  simulation?: SimulationMetrics;
  skills: readonly SkillAssessment[];
  skillsComplete: boolean;
};

export type LearningProfileState =
  | { status: "unavailable" | "loading" | "empty" }
  | { status: "failed"; retry?: () => void }
  | { status: "stale" | "rebuilding" }
  | { status: "ready"; snapshot: ProfileSnapshot };

export function matchesProfileScope(snapshot: ProfileSnapshot, scope: LearningScope) {
  return snapshot.scope.userId === scope.userId &&
    snapshot.scope.licenseClass === scope.licenseClass &&
    snapshot.scope.domain === scope.domain;
}

export function coverageRatio(coverage?: Coverage) {
  if (!coverage || !Number.isSafeInteger(coverage.available) || coverage.available <= 0 ||
    !Number.isSafeInteger(coverage.practiced) || coverage.practiced < 0 ||
    coverage.practiced > coverage.available) return null;
  return coverage.practiced / coverage.available;
}

export function assessedEstimate(skill: SkillAssessment) {
  if ((skill.status !== "NEEDS_REINFORCEMENT" && skill.status !== "ON_TRACK") ||
    (skill.confidence !== "MEDIUM" && skill.confidence !== "HIGH") ||
    skill.estimate === null || !Number.isFinite(skill.estimate) ||
    skill.estimate < 0 || skill.estimate > 1) return null;
  return skill.estimate;
}

export function observedSimulationAverage(metrics?: SimulationMetrics) {
  if (!metrics?.windowId || !Number.isSafeInteger(metrics.attempts) || metrics.attempts <= 0 ||
    metrics.average === null || !Number.isFinite(metrics.average) ||
    metrics.average < 0 || metrics.average > 5) return null;
  return metrics.average;
}

export function validBreakdown<Key extends string | number>(
  breakdown: Breakdown<Key> | undefined,
  keys: readonly Key[],
  windowId: string,
  total: number,
) {
  if (!breakdown || !windowId || breakdown.windowId !== windowId ||
    breakdown.total !== total || !Number.isSafeInteger(total) || total <= 0) return false;
  const counts = keys.map((key) => breakdown.counts[key]);
  return counts.every((count) => Number.isSafeInteger(count) && count >= 0) &&
    counts.reduce((sum, count) => sum + count, 0) === total;
}
