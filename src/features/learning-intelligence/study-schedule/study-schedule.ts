import { recommendationId, recommendationGoalLabels, type RecommendationGoal } from "../recommendations/practice-recommendation";
import { recommendationHref } from "../recommendations/recommendation-navigation";
import { practiceExecutionHref } from "../practice-result/practice-result";
import type { LearningDomain, LearningScope } from "../workspace/workspace-scope";

export type ScheduleScope = Pick<LearningScope, "userId" | "licenseClass">;
export type ScheduleCapabilities = { simulationEnabled: boolean; simulationReady: boolean };
type Calendar = { scope: ScheduleScope; localDate: string; timezone: string };

export type StudyGoal = { dailyMinutes: number; timezone: string };
type ActivityStatus = "ready" | "active" | "sync-pending" | "completed" | "skipped" | "abandoned";

export type ScheduleExecution =
  | { status: "active"; executionId: string; cursorLabel?: string }
  | { status: "sync-pending" | "completed" | "abandoned"; executionId: string; resultReadable: boolean }
  | { status: "checking" };

export type StudyActivity = {
  id: string;
  title: string;
  goal?: RecommendationGoal;
  domain: LearningDomain;
  status: ActivityStatus;
  estimatedMinutes: number;
  itemCount?: number;
  progress?: { completed: number; total: number };
  canOpen: boolean;
  canSkip: boolean;
  execution?: ScheduleExecution;
};

type DailyPlan = {
  revision: string;
  budgetMinutes: number;
  canReplan: boolean;
  activities: readonly StudyActivity[];
};

export type StudyPlanSnapshot = Calendar & {
  revision: string;
  goal: StudyGoal | null;
  goalRevision?: number;
  goalType?: string;
  goalOptions: {
    minutes: readonly number[];
    timezones: readonly string[];
    minuteRange?: { min: number; max: number };
  } | null;
  canGenerate: boolean;
  plan: DailyPlan | null;
};

export type DueReview = {
  id: string;
  title: string;
  domain: LearningDomain;
  dueAt: string;
  canOpen: boolean;
  execution?: ScheduleExecution;
};

export type ReviewSnapshot = Calendar & { items: readonly DueReview[]; unavailableDomains?: readonly LearningDomain[] };

export type StudyPlanAction =
  | { kind: "save-goal"; goal: StudyGoal }
  | { kind: "generate" | "replan" }
  | { kind: "skip"; itemId: string };

export function scheduleScopeMatches(actual: ScheduleScope, expected: ScheduleScope) {
  return actual.userId === expected.userId && actual.licenseClass === expected.licenseClass;
}

function positiveInteger(value: number) {
  return Number.isSafeInteger(value) && value > 0;
}

function domainSupported(domain: LearningDomain, capability: ScheduleCapabilities) {
  return domain === "theory" || (domain === "simulation" && capability.simulationEnabled);
}

export function canOpenDomain(domain: LearningDomain, capability: ScheduleCapabilities) {
  return domainSupported(domain, capability) && (domain === "theory" || capability.simulationReady);
}

export function localDateAt(timestamp: string, timezone: string) {
  if (!/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/.test(timestamp)) return null;
  const instant = new Date(timestamp);
  if (!Number.isFinite(instant.valueOf())) return null;
  try {
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" });
    const parts = Object.fromEntries(date.formatToParts(instant).map(({ type, value }) => [type, value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  } catch {
    return null;
  }
}

function validCalendar(snapshot: Calendar, scope: ScheduleScope) {
  if (!scheduleScopeMatches(snapshot.scope, scope) || !/^\d{4}-\d{2}-\d{2}$/.test(snapshot.localDate)) return false;
  const iso = `${snapshot.localDate}T12:00:00Z`;
  return localDateAt(iso, "UTC") === snapshot.localDate && Boolean(localDateAt(iso, snapshot.timezone));
}

export function studyPlanTotals(activities: readonly StudyActivity[]) {
  let done = 0;
  let theory = 0;
  let simulation = 0;
  for (const item of activities) {
    if (item.status === "completed") done++;
    if (item.status === "skipped") continue;
    if (item.domain === "theory") theory += item.estimatedMinutes;
    else simulation += item.estimatedMinutes;
  }
  return { done, total: activities.length, theory, simulation, planned: theory + simulation };
}

function validExecution(execution: ScheduleExecution | undefined) {
  return !execution || execution.status === "checking" || Boolean(recommendationId(execution.executionId));
}

export function validStudyPlan(snapshot: StudyPlanSnapshot, scope: ScheduleScope, capability: ScheduleCapabilities) {
  if (!validCalendar(snapshot, scope) || !snapshot.revision) return false;
  const { goal, goalOptions, plan } = snapshot;
  const validTimezone = (value: string) => Boolean(localDateAt(`${snapshot.localDate}T12:00:00Z`, value));
  const range = goalOptions?.minuteRange;
  if (range && (!positiveInteger(range.min) || !positiveInteger(range.max) || range.min > range.max)) return false;
  if (goalOptions && (
    !goalOptions.minutes.every(positiveInteger) || !goalOptions.timezones.every(validTimezone) ||
    new Set(goalOptions.minutes).size !== goalOptions.minutes.length ||
    new Set(goalOptions.timezones).size !== goalOptions.timezones.length
  )) return false;
  if (goal && (!positiveInteger(goal.dailyMinutes) || !validTimezone(goal.timezone))) return false;
  if (!plan) return true;
  return Boolean(plan.revision) && positiveInteger(plan.budgetMinutes) &&
    new Set(plan.activities.map(({ id }) => id)).size === plan.activities.length &&
    studyPlanTotals(plan.activities).planned <= plan.budgetMinutes &&
    plan.activities.every((item) => Boolean(recommendationId(item.id)) && validExecution(item.execution) &&
      domainSupported(item.domain, capability) && positiveInteger(item.estimatedMinutes) &&
      (item.itemCount === undefined || positiveInteger(item.itemCount)) &&
      (item.goal === undefined || Object.hasOwn(recommendationGoalLabels, item.goal)));
}

export function canSkipActivity(item: StudyActivity) {
  return item.status === "ready" && item.canSkip && !item.execution;
}

export function canSetDailyMinutes(options: NonNullable<StudyPlanSnapshot["goalOptions"]>, minutes: number) {
  if (!positiveInteger(minutes)) return false;
  const range = options.minuteRange;
  return range ? minutes >= range.min && minutes <= range.max : options.minutes.includes(minutes);
}

export function canChangeStudyPlan(snapshot: StudyPlanSnapshot, action: StudyPlanAction) {
  if (action.kind === "save-goal") {
    const { goalOptions } = snapshot;
    const { dailyMinutes, timezone } = action.goal;
    return Boolean(goalOptions && canSetDailyMinutes(goalOptions, dailyMinutes) &&
      goalOptions.timezones.includes(timezone) &&
      (snapshot.goal?.dailyMinutes !== action.goal.dailyMinutes || snapshot.goal.timezone !== action.goal.timezone));
  }
  if (action.kind === "generate") return Boolean(snapshot.goal && !snapshot.plan && snapshot.canGenerate);
  if (action.kind === "replan") return Boolean(snapshot.plan?.canReplan);
  if (action.kind === "skip") {
    const item = snapshot.plan?.activities.find(({ id }) => id === action.itemId);
    return Boolean(item && canSkipActivity(item));
  }
  return false;
}

function preservesActivity(previous: StudyActivity, next: StudyActivity | undefined) {
  if (!next || previous.id !== next.id || previous.domain !== next.domain || previous.goal !== next.goal ||
      previous.estimatedMinutes !== next.estimatedMinutes || previous.itemCount !== next.itemCount ||
      previous.status !== next.status) return false;
  if (previous.execution && previous.execution.status !== "checking") {
    return !!next.execution && next.execution.status !== "checking" &&
      next.execution.executionId === previous.execution.executionId &&
      (previous.execution.status === "active" || !previous.execution.resultReadable ||
        (next.execution.status !== "active" && next.execution.resultReadable));
  }
  return !previous.execution || next.execution?.status === "checking";
}

export function confirmsStudyPlanAction(before: StudyPlanSnapshot, after: StudyPlanSnapshot, action: StudyPlanAction) {
  if (after.revision === before.revision) return false;
  if (action.kind === "save-goal") {
    if (after.goal?.dailyMinutes !== action.goal.dailyMinutes || after.goal.timezone !== action.goal.timezone) return false;
    return !before.plan || before.localDate !== after.localDate || before.timezone !== after.timezone ||
      after.plan?.revision === before.plan.revision;
  }
  if (!after.plan || after.localDate !== before.localDate || after.timezone !== before.timezone) return false;
  if (action.kind === "generate") return true;
  if (!before.plan || before.plan.revision === after.plan.revision) return false;
  if (action.kind === "replan") {
    const changed = new Map(after.plan.activities.map((item) => [item.id, item]));
    return before.plan.activities.every((item) =>
      (item.status === "ready" && !item.execution) || preservesActivity(item, changed.get(item.id)));
  }
  if (action.kind === "skip") {
    return after.plan.activities.some(({ id, status, execution }) =>
      id === action.itemId && status === "skipped" && !execution);
  }
  return false;
}

export function reviewGroups(snapshot: ReviewSnapshot, capability: ScheduleCapabilities) {
  const overdue: DueReview[] = [];
  const today: DueReview[] = [];
  for (const review of snapshot.items) {
    if (!domainSupported(review.domain, capability)) continue;
    const date = localDateAt(review.dueAt, snapshot.timezone);
    if (!date || date > snapshot.localDate) continue;
    (date < snapshot.localDate ? overdue : today).push(review);
  }
  return { overdue, today, total: overdue.length + today.length };
}

export function validReviewSchedule(snapshot: ReviewSnapshot, scope: ScheduleScope) {
  return validCalendar(snapshot, scope) && new Set(snapshot.items.map(({ id }) => id)).size === snapshot.items.length &&
    snapshot.items.every((item) => Boolean(recommendationId(item.id)) && validExecution(item.execution) &&
      Boolean(localDateAt(item.dueAt, snapshot.timezone)));
}

export function scheduleExecutionAction(execution: ScheduleExecution, domain: LearningDomain) {
  if (execution.status === "checking") return null;
  if (execution.status === "active") {
    const href = practiceExecutionHref(execution.executionId, domain);
    return href ? { href, label: "Tiếp tục luyện", primary: true } : null;
  }
  if (!execution.resultReadable) return null;
  const href = practiceExecutionHref(execution.executionId, domain, true);
  return href ? { href, label: "Xem kết quả", primary: false } : null;
}

export function studyActivityAction(item: StudyActivity, capability: ScheduleCapabilities) {
  if (item.execution) {
    if (item.execution.status === "active" && !canOpenDomain(item.domain, capability)) return null;
    return scheduleExecutionAction(item.execution, item.domain);
  }
  if (item.status !== "ready" || !item.canOpen || !canOpenDomain(item.domain, capability)) return null;
  return {
    href: recommendationHref(item.domain, { origin: { kind: "plan" }, request: {
      goal: item.goal, target: { kind: "plan-item", id: item.id },
    } }),
    label: "Xem bài luyện",
    primary: true,
  };
}

export function dueReviewAction(item: DueReview, capability: ScheduleCapabilities) {
  if (item.execution) {
    if (item.execution.status === "active" && !canOpenDomain(item.domain, capability)) return null;
    return scheduleExecutionAction(item.execution, item.domain);
  }
  if (!item.canOpen || !canOpenDomain(item.domain, capability)) return null;
  return {
    href: recommendationHref(item.domain, { origin: { kind: "reviews" }, request: {
      goal: "REVIEW_DUE", target: { kind: "review", id: item.id },
    } }),
    label: "Ôn tập",
    primary: true,
  };
}
