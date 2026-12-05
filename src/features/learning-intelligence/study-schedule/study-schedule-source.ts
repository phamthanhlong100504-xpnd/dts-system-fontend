import {
  canChangeStudyPlan, confirmsStudyPlanAction, validStudyPlan,
  type ReviewSnapshot, type ScheduleCapabilities, type ScheduleScope, type StudyPlanAction, type StudyPlanSnapshot,
} from "./study-schedule";

type StudyPlanCommand = {
  action: StudyPlanAction;
  localDate: string;
  timezone: string;
  revision: string;
  planRevision?: string;
  goalRevision?: number;
  goalType?: string;
  operationId: string;
};

export type StudyScheduleSource = {
  readPlan: (scope: ScheduleScope, signal: AbortSignal) => Promise<StudyPlanSnapshot>;
  readReviews: (scope: ScheduleScope, signal: AbortSignal) => Promise<ReviewSnapshot>;
  changePlan: (scope: ScheduleScope, command: StudyPlanCommand, signal: AbortSignal) => Promise<StudyPlanSnapshot>;
};

export async function writeStudyPlan(
  source: StudyScheduleSource, scope: ScheduleScope, capability: ScheduleCapabilities,
  before: StudyPlanSnapshot, action: StudyPlanAction, signal: AbortSignal,
) {
  signal.throwIfAborted();
  if (!validStudyPlan(before, scope, capability) || !canChangeStudyPlan(before, action)) return null;
  const { localDate, timezone, revision, plan } = before;
  const actionKey = action.kind === "save-goal" ? [action.goal.dailyMinutes, action.goal.timezone]
    : action.kind === "skip" ? [action.itemId] : [];
  const operationId = JSON.stringify([scope.userId, scope.licenseClass, localDate, timezone, revision, action.kind, ...actionKey]);
  const after = await source.changePlan(scope, {
    action, localDate, timezone, revision, planRevision: plan?.revision, goalRevision: before.goalRevision, goalType: before.goalType, operationId,
  }, signal);
  signal.throwIfAborted();
  if (!validStudyPlan(after, scope, capability) || !confirmsStudyPlanAction(before, after, action)) {
    throw new Error("Study plan change could not be confirmed");
  }
  return after;
}
