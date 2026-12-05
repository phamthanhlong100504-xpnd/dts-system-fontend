import { learningProfileHref, readProfileFilters, type ProfileFilters } from "../profile/profile-navigation";
import type { LearningDomain } from "../workspace/workspace-scope";
import {
  recommendationGoalLabels, recommendationId,
  type RecommendationGoal, type RecommendationRequest, type RecommendationTarget,
} from "./practice-recommendation";

type SearchParams = { get(name: string): string | null };
type RecommendationOrigin =
  | { kind: "overview" }
  | { kind: "profile"; skillId?: string; filters?: ProfileFilters }
  | { kind: "plan" | "reviews" };

const path = "/practice/ai/recommendations";

export function recommendationHref(
  domain: LearningDomain,
  options: {
    request?: RecommendationRequest;
    origin?: RecommendationOrigin;
    proposalId?: string;
  } = {},
) {
  const query = new URLSearchParams();
  if (domain === "simulation") query.set("domain", domain);
  if (options.request?.goal) query.set("goal", options.request.goal);
  if (options.request?.target) {
    query.set("target", options.request.target.kind);
    query.set("targetId", options.request.target.id);
  }
  const origin = options.origin;
  if (origin && origin.kind !== "overview") query.set("from", origin.kind);
  if (origin?.kind === "profile") {
    if (origin.skillId) query.set("returnSkill", origin.skillId);
    if (origin.filters?.query) query.set("q", origin.filters.query);
    if (origin.filters?.status && origin.filters.status !== "all") query.set("status", origin.filters.status);
    if (origin.filters?.sort === "name") query.set("sort", origin.filters.sort);
  }
  const id = recommendationId(options.proposalId);
  if (options.proposalId !== undefined && !id) throw new Error("Invalid recommendation proposal ID.");
  const location = id ? `${path}/${encodeURIComponent(id)}` : path;
  return query.size ? `${location}?${query}` : location;
}

export function readRecommendationRequest(params: SearchParams): RecommendationRequest | null {
  const goal = params.get("goal");
  if (goal !== null && !Object.hasOwn(recommendationGoalLabels, goal)) return null;
  const kind = params.get("target");
  const rawId = params.get("targetId");
  if (kind === null && rawId === null) return { goal: (goal ?? undefined) as RecommendationGoal | undefined };

  const id = recommendationId(rawId);
  if (!id || (kind !== "skill" && kind !== "plan-item" && kind !== "review")) return null;
  const target: RecommendationTarget = { kind, id };
  return { goal: (goal ?? undefined) as RecommendationGoal | undefined, target };
}

export function recommendationReturn(params: SearchParams, domain: LearningDomain) {
  const from = params.get("from");
  if (from === "profile") {
    const skillId = recommendationId(params.get("returnSkill")) ?? undefined;
    return {
      href: learningProfileHref(domain, readProfileFilters(params), skillId),
      label: skillId ? "Quay lại chi tiết kỹ năng" : "Quay lại hồ sơ năng lực",
    };
  }

  const query = new URLSearchParams();
  if (domain === "simulation") query.set("domain", domain);
  if (from === "plan" || from === "reviews") query.set("section", from);
  return {
    href: query.size ? `/practice/ai?${query}` : "/practice/ai",
    label: from === "plan" ? "Quay lại kế hoạch học tập"
      : from === "reviews" ? "Quay lại lịch ôn tập" : "Quay lại trung tâm học tập AI",
  };
}
