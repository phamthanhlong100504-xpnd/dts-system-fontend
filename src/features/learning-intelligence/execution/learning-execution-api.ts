import { ApiError } from "@/lib/api/envelope";
import { practiceApi } from "@/lib/api";
import { learningIntelligenceApi } from "../learning-intelligence-service";
import type { LearningScope } from "../workspace/workspace-scope";

export const learningTimezone = "Asia/Ho_Chi_Minh";
export const isLearningUuid = (value: string | undefined | null): value is string =>
  typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

type ExecutionBase = { executionId: string; proposalId: string; status: string; timezone: string };
export type TheoryExecution = ExecutionBase & { sourceSessionId: string | null };
export type SimulationExecutionItem = { itemId: string; scenarioId: string; attemptId: string | null; status: string; position: number };
export type LearningExecution = TheoryExecution | (ExecutionBase & { items: SimulationExecutionItem[] });
export type TheorySync = { executionId: string; sourceSessionId: string; syncStatus: string | null; reason: string | null };
type SimulationSync = { executionId: string; itemId: string; attemptId: string; status: string; reason: string | null };

function validateExecution(value: LearningExecution, domain: LearningScope["domain"]) {
  if (!isLearningUuid(value.executionId) || (domain === "simulation") !== ("items" in value)) {
    throw Error("Execution domain mismatch");
  }
  if ("items" in value && value.items.some((item) => !isLearningUuid(item.itemId) ||
      !isLearningUuid(item.scenarioId) || (item.attemptId && !isLearningUuid(item.attemptId)))) {
    throw Error("Invalid simulation execution item");
  }
  return value;
}

export async function readLearningExecution(scope: LearningScope, id: string, signal: AbortSignal) {
  if (!isLearningUuid(id)) throw Error("Invalid execution ID");
  const result = validateExecution(await learningIntelligenceApi.get<LearningExecution>("/me/executions/" + id, { signal }), scope.domain);
  if (result.executionId !== id) throw Error("Execution ID mismatch");
  return result;
}

export async function startLearningExecution(scope: LearningScope, proposalId: string, key: string, signal: AbortSignal) {
  if (!isLearningUuid(proposalId)) throw Error("Invalid proposal ID");
  const execution = validateExecution(await learningIntelligenceApi.post<LearningExecution>(
    "/me/recommendations/" + proposalId + "/start", { licenseClass: scope.licenseClass, timezone: learningTimezone },
    { headers: { "Idempotency-Key": key }, signal },
  ), scope.domain);
  if (execution.proposalId !== proposalId) throw Error("Proposal ID mismatch");
  return execution;
}

export function learningExecutionStorageKey(scope: LearningScope, proposalId?: string) {
  return JSON.stringify(["dts:learning-execution", scope.userId, scope.licenseClass, scope.domain, proposalId ?? "recent"]);
}

export async function startLearningSimulationItem(executionId: string, item: SimulationExecutionItem, signal: AbortSignal) {
  const response = await learningIntelligenceApi.post<{ item: SimulationExecutionItem; sourceStatus: string }>(
    "/me/executions/" + executionId + "/items/" + item.itemId + "/start", undefined,
    { headers: { "Idempotency-Key": item.itemId }, signal },
  );
  if (response.item.itemId !== item.itemId || response.item.scenarioId !== item.scenarioId) throw Error("Simulation item mismatch");
  return response.item;
}

export async function readLearningSimulationAttempt(item: SimulationExecutionItem, signal: AbortSignal) {
  if (!isLearningUuid(item.attemptId)) return null;
  const value = await practiceApi.get<{ attemptId: string; scenarioId: string; status: string }>(
    "/v1/simulations/attempts/" + item.attemptId, { signal },
  );
  if (value.attemptId !== item.attemptId || value.scenarioId !== item.scenarioId) throw Error("Simulation attempt mismatch");
  return value;
}

export async function cancelLearningSimulationAttempt(item: SimulationExecutionItem, eventId: string, signal: AbortSignal) {
  if (!isLearningUuid(item.attemptId)) throw Error("Invalid simulation attempt");
  await practiceApi.post("/v1/simulations/attempts/" + item.attemptId + "/cancel", { eventId }, { signal });
}

export async function readLearningSimulationResult(item: SimulationExecutionItem, signal: AbortSignal) {
  if (!isLearningUuid(item.attemptId)) return null;
  try {
    const result = await practiceApi.get<{
      attemptId: string; scenarioId: string; status: string; score: number; maxScore: number; responseRecorded: boolean;
    }>("/v1/simulations/attempts/" + item.attemptId + "/result", { signal });
    if (result.attemptId !== item.attemptId || result.scenarioId !== item.scenarioId) throw Error("Simulation result mismatch");
    return result;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.errorCode === "SIMULATION_RESULT_NOT_READY")) return null;
    throw error;
  }
}

export async function reconcileLearningSimulationItem(executionId: string, item: SimulationExecutionItem, signal: AbortSignal) {
  const sync = await learningIntelligenceApi.post<SimulationSync>(
    "/me/executions/" + executionId + "/items/" + item.itemId + "/reconcile", undefined, { signal },
  );
  if (sync.executionId !== executionId || sync.itemId !== item.itemId || sync.attemptId !== item.attemptId) {
    throw Error("Simulation sync mismatch");
  }
  return sync;
}

export async function readTheorySync(execution: TheoryExecution, signal: AbortSignal) {
  const endpoint = "/me/executions/" + execution.executionId;
  const before = await learningIntelligenceApi.get<TheorySync>(endpoint + "/sync", { signal });
  if (before.executionId !== execution.executionId || before.sourceSessionId !== execution.sourceSessionId) {
    throw Error("Theory sync mismatch");
  }
  if (before.syncStatus === "APPLIED") return before;
  const after = await learningIntelligenceApi.post<TheorySync>(endpoint + "/reconcile", undefined, { signal });
  if (after.executionId !== execution.executionId || after.sourceSessionId !== execution.sourceSessionId) {
    throw Error("Theory sync mismatch");
  }
  return after;
}
