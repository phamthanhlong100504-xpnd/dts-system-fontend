import { recommendationId } from "../recommendations/practice-recommendation";
import { simulationReactionLabels } from "../simulation-playlist/simulation-playlist";
import type { LearningScope } from "../workspace/workspace-scope";

export type TheoryOutcome = "correct" | "wrong" | "unanswered";
export type TheoryResultQuestion = {
  id: string;
  text: string;
  outcome: TheoryOutcome;
  options: readonly { id: string; label: string; text: string }[];
  selectedId?: string;
  correctId?: string;
  image?: string;
  explanation?: string;
  critical?: boolean;
};

type SimulationResultItem = {
  id: string;
  title: string;
  outcome: { score: number; reaction: keyof typeof simulationReactionLabels } | null;
  replayUrl?: string;
};

type ResultIdentity = { scope: LearningScope; executionId: string; resultId: string };
type ConfirmedResult = ResultIdentity & {
  title: string;
  elapsedSeconds?: number;
  status: "finished" | "ended";
};

export type TheoryPracticeResult = ConfirmedResult & {
  domain: "theory";
  questions: readonly TheoryResultQuestion[];
  skills?: readonly { id: string; title: string; questionIds: readonly string[] }[];
};

export type SimulationPracticeResult = ConfirmedResult & {
  domain: "simulation";
  items: readonly SimulationResultItem[];
};

export type PracticeResult = TheoryPracticeResult | SimulationPracticeResult;

export type PracticeResultSync = ResultIdentity & {
  state: "PENDING" | "PROCESSING" | "EVIDENCE_READY" | "APPLIED" | "RETRY_PENDING" | "RECONCILIATION_REQUIRED";
  allRequiredApplied: boolean;
};

export function matchesLearningScope(left: LearningScope, right: LearningScope) {
  return left.userId === right.userId && left.licenseClass === right.licenseClass && left.domain === right.domain;
}

export function validPracticeResult(result: PracticeResult, identity: ResultIdentity) {
  if (!matchesLearningScope(result.scope, identity.scope) || result.domain !== identity.scope.domain ||
      result.executionId !== identity.executionId || result.resultId !== identity.resultId) return false;
  const rows = result.domain === "theory" ? result.questions : result.items;
  if (!rows.length || new Set(rows.map(({ id }) => id)).size !== rows.length) return false;
  if (result.domain === "theory") {
    return result.questions.every((question) => {
      const ids = question.options.map(({ id }) => id);
      return !!question.id && new Set(ids).size === ids.length &&
        (question.outcome === "correct" || question.outcome === "wrong" || question.outcome === "unanswered") &&
        (question.outcome === "unanswered" ? !question.selectedId : !question.selectedId || ids.includes(question.selectedId)) &&
        (!question.correctId || ids.includes(question.correctId)) &&
        (!question.selectedId || !question.correctId ||
          (question.selectedId === question.correctId) === (question.outcome === "correct"));
    });
  }

  return result.items.every(({ id, outcome }) => !!id && (!outcome ||
    (Number.isInteger(outcome.score) && outcome.score >= 0 && outcome.score <= 5 &&
     Object.hasOwn(simulationReactionLabels, outcome.reaction) &&
     (outcome.reaction === "UNKNOWN" || (outcome.reaction === "IN_WINDOW" ? outcome.score > 0 : outcome.score === 0)))));
}

export function theoryResultTotals(questions: readonly TheoryResultQuestion[]) {
  const counts = { correct: 0, wrong: 0, unanswered: 0, total: questions.length };
  for (const { outcome } of questions) counts[outcome]++;
  return counts;
}

export function simulationResultTotals(items: SimulationPracticeResult["items"]) {
  const scores = items.flatMap(({ outcome }) => outcome ? [outcome.score] : []);
  return {
    total: items.length,
    scored: scores.length,
    average: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null,
  };
}

export function practiceExecutionHref(executionId: string, domain: LearningScope["domain"], result = false) {
  const id = recommendationId(executionId);
  if (!id) return null;
  return `/practice/ai/executions/${encodeURIComponent(id)}${result ? "/result" : ""}${domain === "simulation" ? "?domain=simulation" : ""}`;
}
