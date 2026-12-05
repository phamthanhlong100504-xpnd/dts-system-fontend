import type { LearningDomain } from "../workspace/workspace-scope";
import { assessmentLabels, type AssessmentStatus, type SkillAssessment } from "./learning-profile";

export type ProfileFilters = {
  query: string;
  status: AssessmentStatus | "all";
  sort: "priority" | "name";
};

export function readProfileFilters(params: { get(name: string): string | null }): ProfileFilters {
  const status = Object.keys(assessmentLabels).find((key) => key === params.get("status")) as AssessmentStatus | undefined;
  return {
    query: (params.get("q") ?? "").trim().slice(0, 100),
    status: status ?? "all",
    sort: params.get("sort") === "name" ? "name" : "priority",
  };
}

export function learningProfileHref(domain: LearningDomain, filters?: ProfileFilters, skillId?: string) {
  const query = new URLSearchParams();
  if (domain === "simulation") query.set("domain", domain);
  if (filters?.query) query.set("q", filters.query);
  if (filters?.status && filters.status !== "all") query.set("status", filters.status);
  if (filters?.sort === "name") query.set("sort", filters.sort);
  const hasSkill = skillId && skillId !== "." && skillId !== "..";
  const path = hasSkill ? `/practice/ai/profile/${encodeURIComponent(skillId)}` : "/practice/ai/profile";
  return query.size ? `${path}?${query}` : path;
}

const priority: Record<AssessmentStatus, number> = {
  NEEDS_REINFORCEMENT: 0,
  ON_TRACK: 1,
  INSUFFICIENT_DATA: 2,
  NOT_STARTED: 3,
};

function searchText(text: string) {
  return text.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}

export function selectProfileSkills(skills: readonly SkillAssessment[], filters: ProfileFilters) {
  const query = searchText(filters.query);
  return skills.filter((skill) => {
    return (filters.status === "all" || skill.status === filters.status) &&
      searchText(skill.name).includes(query);
  }).sort((first, second) => {
    const byStatus = filters.sort === "priority" ? priority[first.status] - priority[second.status] : 0;
    return byStatus || first.name.localeCompare(second.name, "vi");
  });
}
