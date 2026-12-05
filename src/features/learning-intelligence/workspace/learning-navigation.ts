import { learningProfileHref } from "../profile/profile-navigation";
import type { LearningDomain } from "./workspace-scope";

export const learningSections = [
  { id: "overview", label: "Tổng quan" },
  { id: "profile", label: "Hồ sơ năng lực" },
  { id: "plan", label: "Kế hoạch học tập" },
  { id: "reviews", label: "Lịch ôn tập" },
] as const;

export type LearningSection = (typeof learningSections)[number]["id"];

export function readLearningLocation(
  params: { get(name: string): string | null },
  supportsSimulation: boolean,
) {
  const domain: LearningDomain =
    params.get("domain") === "simulation" && supportsSimulation ? "simulation" : "theory";
  const section = learningSections.find(({ id }) => id === params.get("section"))?.id ?? "overview";
  return { domain, section };
}

export function learningWorkspaceHref(
  domain: LearningDomain,
  section: LearningSection = "overview",
) {
  if (section === "profile") return learningProfileHref(domain);
  const query = new URLSearchParams();
  if (domain === "simulation") query.set("domain", domain);
  if (section !== "overview") query.set("section", section);
  return query.size ? `/practice/ai?${query}` : "/practice/ai";
}
