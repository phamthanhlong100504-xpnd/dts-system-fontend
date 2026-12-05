import { isAxiosError } from "axios";
import { learningIntelligenceApi } from "../learning-intelligence-service";
import { recommendationGoalLabels, recommendationId, type RecommendationGoal } from "../recommendations/practice-recommendation";
import type { LearningDomain } from "../workspace/workspace-scope";
import { localDateAt, type ReviewSnapshot, type ScheduleScope, type StudyActivity, type StudyPlanSnapshot } from "./study-schedule";
import type { StudyScheduleSource } from "./study-schedule-source";

const defaultTimezone = "Asia/Ho_Chi_Minh";
const statuses = {
  PLANNED: "ready", READY: "ready", IN_PROGRESS: "active", COMPLETED_SYNC_PENDING: "sync-pending",
  COMPLETED: "completed", SKIPPED: "skipped", ABANDONED: "abandoned",
} as const;

type PlanResponse = {
  id: string;
  status: string;
  planDate: string;
  timezone: string;
  dailyMinutes: number;
  revision: number;
  items: {
    id: string;
    domain: "THEORY" | "SIMULATION";
    goal: RecommendationGoal;
    estimatedMinutes: number;
    requestedCount: number;
    status: keyof typeof statuses;
    executionId: string | null;
    proposalId?: string | null;
  }[];
};

type GoalState = {
  licenseClass: string;
  goal: { dailyMinutes: number; timezone: string; revision: number; goalType: string } | null;
  minimumDailyMinutes: number;
  maximumDailyMinutes: number;
};

type ReviewResponse = {
  domain: "THEORY" | "SIMULATION";
  licenseClass: string;
  availability: string;
  items: { scheduleId: string; skillId: string; skillName: string; dueAt: string; timezone: string }[];
};

function readDate(timezone: string) {
  const localDate = localDateAt(new Date().toISOString(), timezone);
  if (!localDate) throw new Error("Invalid study timezone");
  return localDate;
}

function mapPlan(scope: ScheduleScope, response: PlanResponse | null, settings: GoalState): StudyPlanSnapshot {
  if (response && (!recommendationId(response.id) || !Number.isSafeInteger(response.revision) || response.revision < 1)) {
    throw new Error("Invalid study plan revision");
  }
  if (settings.licenseClass !== scope.licenseClass) throw Error("Study goal scope mismatch");
  const goal = settings.goal;
  const timezone = response?.timezone ?? goal?.timezone ?? defaultTimezone;
  const proposedMinutes = [...new Set([15, 25, 40, settings.minimumDailyMinutes])]
    .filter((minutes) => minutes >= settings.minimumDailyMinutes && minutes <= settings.maximumDailyMinutes)
    .sort((a, b) => a - b);
  const revision = response ? `${response.id}:${response.revision}` : "no-plan";
  return {
    scope, timezone, localDate: response?.planDate ?? readDate(timezone),
    revision: String(goal?.revision ?? 0) + ":" + revision,
    goal: goal ? { dailyMinutes: goal.dailyMinutes, timezone: goal.timezone } : null,
    goalRevision: goal?.revision ?? 0, goalType: goal?.goalType,
    goalOptions: {
      minutes: proposedMinutes,
      timezones: [...new Set([goal?.timezone ?? defaultTimezone, defaultTimezone])],
      minuteRange: { min: settings.minimumDailyMinutes, max: settings.maximumDailyMinutes },
    },
    canGenerate: Boolean(goal),
    plan: response && {
      revision, budgetMinutes: response.dailyMinutes, canReplan: ["READY", "IN_PROGRESS", "PARTIAL", "PLANNED", "ACTIVE"].includes(response.status),
      activities: response.items.map((item): StudyActivity => {
        if (!Object.hasOwn(statuses, item.status) || !["THEORY", "SIMULATION"].includes(item.domain)) {
          throw new Error("Invalid study activity");
        }
        return {
          id: item.id,
          title: recommendationGoalLabels[item.goal] ?? (item.domain === "THEORY" ? "Luyện lý thuyết" : "Luyện mô phỏng"),
          goal: Object.hasOwn(recommendationGoalLabels, item.goal) ? item.goal : undefined,
          domain: item.domain === "THEORY" ? "theory" : "simulation",
          estimatedMinutes: item.estimatedMinutes,
          itemCount: item.requestedCount > 0 ? item.requestedCount : undefined,
          status: statuses[item.status],
          canOpen: item.status === "READY" && Boolean(recommendationId(item.proposalId)),
          execution: item.executionId ? (item.status === "IN_PROGRESS"
            ? { status: "active", executionId: item.executionId }
            : { status: item.status === "COMPLETED" ? "completed" : item.status === "ABANDONED" ? "abandoned" : "sync-pending",
                executionId: item.executionId, resultReadable: ["COMPLETED", "COMPLETED_SYNC_PENDING"].includes(item.status) }) : undefined,
          canSkip: item.status === "READY" && !item.executionId,
        };
      }),
    },
  };
}

async function readPlan(scope: ScheduleScope, signal: AbortSignal) {
  const config = { params: { licenseClass: scope.licenseClass }, signal };
  const [goal, plan] = await Promise.all([
    learningIntelligenceApi.get<GoalState>("/me/study-goal", config),
    learningIntelligenceApi.get<PlanResponse>("/me/plans/today", config).catch((error: unknown) => {
      if (isAxiosError(error) && error.response?.status === 404 && !error.response.data) return null;
      throw error;
    }),
  ]);
  return mapPlan(scope, plan, goal);
}

function createStudyScheduleSource(includesSimulation: boolean): StudyScheduleSource {
  return {
    readPlan,
    async readReviews(scope, signal): Promise<ReviewSnapshot> {
      const domains = includesSimulation ? ["THEORY", "SIMULATION"] as const : ["THEORY"] as const;
      const results = await Promise.all(domains.map(async (domain) => {
        const result = await learningIntelligenceApi.get<ReviewResponse>("/me/reviews/due", {
          params: { licenseClass: scope.licenseClass, domain }, signal,
        });
        if (result.domain !== domain || result.licenseClass !== scope.licenseClass) throw new Error("Review scope mismatch");
        return result;
      }));
      const available = results.filter(({ availability }) => availability === "AVAILABLE");
      const unavailableDomains = results.filter(({ availability }) => !["AVAILABLE", "PROFILE_UNAVAILABLE"].includes(availability))
        .map(({ domain }): LearningDomain => domain === "THEORY" ? "theory" : "simulation");
      const timezone = defaultTimezone;
      return {
        scope, timezone, localDate: readDate(timezone), unavailableDomains,
        items: available.flatMap(({ domain, items }) => items.map(({ scheduleId, skillId, skillName, dueAt }) => ({
          id: scheduleId, title: skillName, domain: domain === "THEORY" ? "theory" : "simulation", dueAt, canOpen: Boolean(recommendationId(skillId)),
        }))),
      };
    },
    async changePlan(scope, { action, planRevision, goalRevision, goalType }, signal) {
      if (action.kind === "save-goal") {
        await learningIntelligenceApi.put("/me/study-goal", {
          licenseClass: scope.licenseClass, goalType: goalType ?? "DAILY_PRACTICE", ...action.goal,
          expectedRevision: goalRevision ?? 0,
        }, { signal });
        return readPlan(scope, signal);
      }
      const [planId, revision] = planRevision?.split(":") ?? [];
      const expectedRevision = revision === undefined ? 0 : Number(revision);
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw Error("Invalid study plan revision");
      if (action.kind === "skip") {
        if (!recommendationId(planId) || !recommendationId(action.itemId) || expectedRevision < 1) throw Error("Invalid plan item");
        await learningIntelligenceApi.post(
          `/me/plans/${encodeURIComponent(planId)}/items/${encodeURIComponent(action.itemId)}/skip`,
          { expectedRevision }, { signal },
        );
      } else {
        await learningIntelligenceApi.post("/me/plans/today/generate", {
          licenseClass: scope.licenseClass, expectedRevision, replan: action.kind === "replan",
        }, { signal });
      }
      return readPlan(scope, signal);
    },
  };
}

export const theoryStudySchedule = createStudyScheduleSource(false);
export const fullStudySchedule = createStudyScheduleSource(true);
