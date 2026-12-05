import type { LearningScope } from "../workspace/workspace-scope";
import { isLearningUuid, learningExecutionStorageKey } from "../execution/learning-execution-api";
import { learningIntelligenceApi } from "../learning-intelligence-service";
import { recommendationGoalLabels, type PracticeProposal, type RecommendationGoal, type RecommendationPreview, type RecommendationRequest } from "./practice-recommendation";

export type WireProposal = {
  status: string; proposalId: string | null; releaseId: string; estimatedDurationMs: number; shortfall: number;
  expiresAt: string | null; items: { position: number; contentId: string; goal: RecommendationGoal }[];
};

export type RecommendationInput = { domain: string; licenseClass: string; goal: RecommendationGoal; count: number; budgetMinutes: number; targetSkillId?: string };
type PlanLookup = { items: { id: string; goal: string; domain: string; status: string; proposalId: string | null; executionId: string | null }[] };
type ReviewLookup = { items: { scheduleId: string; skillId: string }[] };
type Entry =
  | { kind: "proposal"; proposal: PracticeProposal }
  | { kind: "plan"; proposalId: string }
  | { kind: "resume"; executionId: string }
  | { kind: "preview"; preview: RecommendationPreview; input: RecommendationInput }
  | { kind: "cold-start"; input: RecommendationInput }
  | { kind: "unavailable" | "insufficient" };

export function previewOf(wire: WireProposal, scope: LearningScope, request: RecommendationRequest, goal: RecommendationGoal): RecommendationPreview {
  const basic = {
    context: { scope, request, releaseId: wire.releaseId }, goal,
    title: scope.domain === "theory" ? "Luyện lý thuyết cùng AI" : "Luyện mô phỏng cùng AI",
    itemCount: wire.items.length, durationMinutes: Math.ceil(wire.estimatedDurationMs / 60_000),
    shortfall: wire.shortfall, reasons: [...new Set(wire.items.map((item) => item.goal))],
  };
  if (scope.domain === "simulation") return { ...basic, domain: "simulation",
    scenarios: wire.items.map((item) => ({ id: item.contentId, title: "Tình huống " + item.position })) };
  const counts = new Map<RecommendationGoal, number>();
  for (const item of wire.items) {
    if (!Object.hasOwn(recommendationGoalLabels, item.goal)) throw Error("Unknown recommendation goal");
    counts.set(item.goal, (counts.get(item.goal) ?? 0) + 1);
  }
  return { ...basic, domain: "theory", groups: [...counts].map(([goal, count]) => ({ goal, count })) };
}

export async function loadRecommendation(scope: LearningScope, request: RecommendationRequest, id: string | undefined, signal: AbortSignal): Promise<Entry> {
  const domain = scope.domain === "theory" ? "THEORY" : "SIMULATION";
  if (request.target?.kind === "plan-item") {
    const plan = await learningIntelligenceApi.get<PlanLookup>("/me/plans/today", { params: { licenseClass: scope.licenseClass }, signal });
    const item = plan.items.find((item) => item.id === request.target?.id && item.domain === domain);
    if (item && isLearningUuid(item.executionId)) return { kind: "resume", executionId: item.executionId };
    if (item?.status === "READY" && isLearningUuid(item.proposalId)) return { kind: "plan", proposalId: item.proposalId };
    return { kind: "unavailable" };
  }
  let targetSkillId = request.target?.id;
  if (request.target?.kind === "review") {
    const due = await learningIntelligenceApi.get<ReviewLookup>("/me/reviews/due", {
      params: { domain, licenseClass: scope.licenseClass, limit: 50 }, signal,
    });
    targetSkillId = due.items.find((item) => item.scheduleId === request.target?.id)?.skillId;
    if (!isLearningUuid(targetSkillId)) return { kind: "unavailable" };
  }
  if (targetSkillId && !isLearningUuid(targetSkillId)) return { kind: "unavailable" };
  if (id && isLearningUuid(id)) {
    const stored = sessionStorage.getItem(learningExecutionStorageKey(scope, id) + ":proposal");
    if (stored) {
      const wire = JSON.parse(stored) as WireProposal;
      if (wire.proposalId === id && wire.expiresAt) {
        return { kind: "proposal", proposal: { id, preview: previewOf(wire, scope, request, request.goal ?? "MIXED_CHECK"),
          validity: { status: "ready", expiresAt: wire.expiresAt } } };
      }
    }
    return { kind: "unavailable" };
  }
  const input: RecommendationInput = { domain, licenseClass: scope.licenseClass, goal: request.goal ?? "MIXED_CHECK",
    count: domain === "THEORY" ? 10 : 5, budgetMinutes: 10, targetSkillId };
  const wire = await learningIntelligenceApi.get<WireProposal>("/me/recommendations", { params: input, signal });
  if (wire.status === "PREVIEW") return { kind: "preview", preview: previewOf(wire, scope, request, input.goal), input };
  if (wire.status === "INSUFFICIENT_ELIGIBLE_CONTENT") return { kind: "insufficient" };
  if (!request.target) return { kind: "cold-start", input };
  return { kind: "unavailable" };
}
