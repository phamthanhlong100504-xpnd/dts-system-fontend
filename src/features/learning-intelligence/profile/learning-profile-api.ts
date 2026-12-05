import { learningIntelligenceApi } from "../learning-intelligence-service";
import type { LearningScope } from "../workspace/workspace-scope";
import { assessmentLabels, responseLabels, type LearningProfileState, type SkillAssessment } from "./learning-profile";

type SkillMetrics = {
  assessment_status: SkillAssessment["status"];
  confidence_level: SkillAssessment["confidence"];
  trend_status: SkillAssessment["trend"] | "UNDETERMINED";
  performance_estimate: number | null;
  eligible_count: number;
  distinct_count: number;
  attempt_count: number;
  correct_count: number | null;
  incorrect_count: number | null;
  average_score?: number | null;
  score_histogram?: Record<0 | 1 | 2 | 3 | 4 | 5, number> | null;
  reaction_counts?: Record<keyof typeof responseLabels, number> | null;
};

type ProfileResponse = {
  domain: string;
  licenseClass: string;
  availability: string;
  projectionStatus: string | null;
  releaseId: string | null;
  revision: number | null;
  cutoff: number | null;
  asOf: string | null;
  skills: { id: string; name: string; metrics: SkillMetrics }[];
};

export async function readLearningProfile(scope: LearningScope, signal: AbortSignal): Promise<LearningProfileState> {
  const domain = scope.domain === "theory" ? "THEORY" : "SIMULATION";
  const profile = await learningIntelligenceApi.get<ProfileResponse>("/me/profile", {
    params: { licenseClass: scope.licenseClass, domain }, signal,
  });
  if (profile.domain !== domain || profile.licenseClass !== scope.licenseClass) throw new Error("Profile scope mismatch");
  if (profile.availability === "NO_LEARNING_DATA") return { status: "empty" };
  if (profile.availability === "PROFILE_PENDING") {
    return { status: profile.projectionStatus === "STALE" ? "stale" : "rebuilding" };
  }
  if (profile.availability !== "AVAILABLE") return { status: "unavailable" };
  if (!profile.releaseId || !profile.asOf || profile.revision === null || profile.cutoff === null) {
    throw new Error("Profile revision is missing");
  }

  const statusCounts = { NOT_STARTED: 0, INSUFFICIENT_DATA: 0, NEEDS_REINFORCEMENT: 0, ON_TRACK: 0 };
  const skills = profile.skills.map(({ id, name, metrics }): SkillAssessment => {
    const status = metrics.assessment_status;
    if (!Object.hasOwn(assessmentLabels, status)) throw new Error("Unknown assessment status");
    statusCounts[status]++;
    const { correct_count: correct, incorrect_count: incorrect, attempt_count: total } = metrics;
    const windowId = String(profile.revision);
    const counts = metrics.reaction_counts;
    const histogram = metrics.score_histogram;
    return {
      id, name, status,
      confidence: metrics.confidence_level,
      trend: metrics.trend_status === "UNDETERMINED" ? "UNKNOWN" : metrics.trend_status,
      estimate: metrics.performance_estimate,
      coverage: { practiced: metrics.distinct_count, available: metrics.eligible_count },
      simulation: scope.domain === "simulation" ? {
        windowId, attempts: total, average: metrics.average_score ?? null,
        scores: histogram ? { windowId, total, counts: histogram } : undefined,
        responses: counts ? { windowId, total, counts } : undefined,
      } : undefined,
      theory: scope.domain === "theory" && correct !== null && incorrect !== null
        ? { windowId: String(profile.revision), total, counts: { correct, incorrect } }
        : undefined,
    };
  });
  return { status: "ready", snapshot: {
    scope, releaseId: profile.releaseId, revision: String(profile.revision), cutoff: String(profile.cutoff),
    asOf: profile.asOf, skills, skillsComplete: true, statusCounts,
  } };
}
