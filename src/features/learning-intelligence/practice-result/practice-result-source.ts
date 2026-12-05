import { recommendationId } from "../recommendations/practice-recommendation";
import type { LearningScope } from "../workspace/workspace-scope";
import { matchesLearningScope, validPracticeResult, type PracticeResult, type PracticeResultSync } from "./practice-result";

type ExecutionRef = { scope: LearningScope; executionId: string; title: string };
export type PracticeExecution =
  | { status: "none" }
  | { scope: LearningScope; executionId?: string; status: "START_PENDING" | "RECONCILIATION_REQUIRED" }
  | (ExecutionRef & { status: "active"; cursorLabel?: string })
  | (ExecutionRef & { status: "finished" | "ended"; readableResultId?: string });

export type ExecutionReader = (
  scope: LearningScope, executionId: string | undefined, signal: AbortSignal,
) => Promise<PracticeExecution>;

export async function readPracticeExecution(read: ExecutionReader, scope: LearningScope, id: string | undefined, signal: AbortSignal) {
  if (id !== undefined && !recommendationId(id)) throw Error("Invalid execution ID");
  const execution = await read(scope, id, signal);
  signal.throwIfAborted();
  if (execution.status === "none") return execution;
  if (!matchesLearningScope(execution.scope, scope) ||
      (id !== undefined && execution.executionId !== id) ||
      (execution.executionId !== undefined && !recommendationId(execution.executionId))) throw Error("Execution scope mismatch");
  return execution;
}

type PracticeResultSource = {
  readExecution: ExecutionReader;
  readResult: (scope: LearningScope, executionId: string, resultId: string, signal: AbortSignal) => Promise<PracticeResult>;
  readSync: (scope: LearningScope, executionId: string, resultId: string, signal: AbortSignal) => Promise<PracticeResultSync>;
  invalidateProgress: (scope: LearningScope) => void;
};

export function createPracticeResultReader(scope: LearningScope, executionId: string, source: PracticeResultSource) {
  let invalidatedResult: string | undefined;
  return {
    scope,
    async read(signal: AbortSignal) {
      const execution = await readPracticeExecution(source.readExecution, scope, executionId, signal);
      if (execution.status !== "finished" && execution.status !== "ended") return null;
      const resultId = recommendationId(execution.readableResultId);
      if (!resultId) return null;
      const result = await source.readResult(scope, executionId, resultId, signal);
      signal.throwIfAborted();
      return validPracticeResult(result, { scope, executionId, resultId }) && result.status === execution.status ? result : null;
    },
    async sync(resultId: string, signal: AbortSignal) {
      const data = await source.readSync(scope, executionId, resultId, signal);
      signal.throwIfAborted();
      if (!matchesLearningScope(data.scope, scope) || data.executionId !== executionId ||
          data.resultId !== resultId) throw Error("Result sync scope mismatch");

      if (data.state !== "APPLIED") return data.state;
      if (!data.allRequiredApplied) return "RECONCILIATION_REQUIRED";
      if (invalidatedResult !== resultId) {
        source.invalidateProgress(scope);
        invalidatedResult = resultId;
      }
      return "APPLIED";
    },
  };
}

export type PracticeResultReader = ReturnType<typeof createPracticeResultReader>;
