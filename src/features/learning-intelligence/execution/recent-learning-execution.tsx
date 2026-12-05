"use client";

import { getExamSession } from "@/features/practice/practice-service";
import { ResumePracticeCard, usePracticeResume } from "../practice-result/resume-practice-card";
import type { ExecutionReader } from "../practice-result/practice-result-source";
import { readForLearner } from "../workspace/use-workspace";
import { normalizeLearningLicense, type LearningScope } from "../workspace/workspace-scope";
import { isLearningUuid, learningExecutionStorageKey, readLearningExecution } from "./learning-execution-api";

const readRecent: ExecutionReader = async (scope, suppliedId, outerSignal) => {
  const id = suppliedId ?? sessionStorage.getItem(learningExecutionStorageKey(scope));
  if (!isLearningUuid(id)) return { status: "none" };
  return readForLearner(scope.userId, outerSignal, async ({ signal }) => {
    const execution = await readLearningExecution(scope, id, signal);
    if (execution.status === "START_PENDING") return { status: "START_PENDING", scope, executionId: id };
    const identity = { scope, executionId: id, title: scope.domain === "theory" ? "Bài luyện lý thuyết" : "Bài luyện mô phỏng" };
    if ("sourceSessionId" in execution && isLearningUuid(execution.sourceSessionId)) {
      const exam = await getExamSession(execution.sourceSessionId, signal);
      if (exam.examId !== execution.sourceSessionId || exam.mode !== "ADAPTIVE" ||
          normalizeLearningLicense(exam.examType) !== scope.licenseClass) throw Error("Theory session scope mismatch");
      if (exam.status === "COMPLETED" || exam.status === "TIMEOUT") {
        return { ...identity, status: "finished", readableResultId: id };
      }
    }
    if (execution.status === "COMPLETED") return { ...identity, status: "finished", readableResultId: id };
    if (execution.status === "ABANDONED") return { ...identity, status: "ended" };
    return { ...identity, status: "active" };
  });
};

export function RecentLearningExecution({ scope }: { scope: LearningScope }) {
  const resume = usePracticeResume(readRecent, scope);
  return resume.state.status === "checking" ? null : <ResumePracticeCard scope={scope} {...resume} />;
}
