import type { LearningScope } from "../workspace/workspace-scope";

export type TheoryPracticeScope = Omit<LearningScope, "domain"> & { domain: "theory" };
export type TheorySessionIdentity = {
  scope: TheoryPracticeScope;
  executionId: string;
  sourceSessionId: string;
};

export type TheoryQuestion = {
  id: string;
  text: string;
  image?: string;
  options: readonly { id: string; text: string }[];
};

export type TheoryFeedback = {
  optionId: string;
  outcome: "correct" | "wrong";
  correctOptionId?: string;
  explanation?: string;
};

export type TheorySession = TheorySessionIdentity & {
  revision: string;
  title: string;
  status: "active" | "paused" | "finished";
  questions: readonly TheoryQuestion[];
  cursor: string;
  feedback: Readonly<Record<string, TheoryFeedback | undefined>>;
  canEditAnswered?: boolean;
  resultId?: string;
};

export type TheoryCommand =
  | { kind: "answer"; questionId: string; optionId: string }
  | { kind: "cursor"; questionId: string }
  | { kind: "pause" | "resume" | "finish" };

export function theorySessionMatches(session: TheorySession, identity: TheorySessionIdentity) {
  return session.scope.userId === identity.scope.userId &&
    session.scope.licenseClass === identity.scope.licenseClass && session.scope.domain === "theory" &&
    session.executionId === identity.executionId && session.sourceSessionId === identity.sourceSessionId;
}

export function validTheorySession(session: TheorySession) {
  if (!session.executionId || !session.sourceSessionId || !session.revision ||
    !session.title.trim() || !session.questions.length ||
    !session.questions.some(({ id }) => id === session.cursor)) return false;

  const questions = new Map(session.questions.map((question) => [question.id, question]));
  if (questions.size !== session.questions.length || session.questions.some(({ id, text, options }) => {
    return !id || !text.trim() || options.length < 2 || options.some((option) => !option.id || !option.text.trim()) ||
      new Set(options.map((option) => option.id)).size !== options.length;
  })) return false;

  return Object.entries(session.feedback).every(([id, feedback]) => {
    if (!feedback) return false;
    const options = questions.get(id)?.options;
    return (feedback.outcome === "correct" || feedback.outcome === "wrong") &&
      Boolean(options?.some(({ id: optionId }) => optionId === feedback.optionId)) &&
      (!feedback.correctOptionId || (Boolean(options?.some(({ id: optionId }) => optionId === feedback.correctOptionId)) &&
        (feedback.correctOptionId === feedback.optionId) === (feedback.outcome === "correct")));
  });
}

export function keepsLockedTheoryOrder(previous: TheorySession, next: TheorySession) {
  return previous.questions.length === next.questions.length &&
    previous.questions.every((question, index) => {
      const candidate = next.questions[index];
      return candidate.id === question.id && candidate.options.length === question.options.length &&
        question.options.every((option, position) => option.id === candidate.options[position].id);
    });
}

export function theoryFeedbackFor(session: TheorySession, questionId: string) {
  return Object.hasOwn(session.feedback, questionId) ? session.feedback[questionId] : undefined;
}

export function theoryProgress(session: TheorySession) {
  let correct = 0;
  let wrong = 0;
  for (const { id } of session.questions) {
    const outcome = theoryFeedbackFor(session, id)?.outcome;
    if (outcome === "correct") correct++;
    if (outcome === "wrong") wrong++;
  }
  const answered = correct + wrong;
  return { correct, wrong, answered, unanswered: session.questions.length - answered };
}

export function canSendTheoryCommand(session: TheorySession, command: TheoryCommand) {
  if (session.status === "paused") return command.kind === "resume";
  if (session.status !== "active" || command.kind === "resume") return false;

  if (command.kind === "answer") {
    if (command.questionId !== session.cursor) return false;
    const previous = theoryFeedbackFor(session, command.questionId);
    if (previous && (!session.canEditAnswered || previous.optionId === command.optionId)) return false;
    return session.questions.find(({ id }) => id === command.questionId)?.options
      .some(({ id }) => id === command.optionId) ?? false;
  }
  if (command.kind === "cursor") {
    return command.questionId !== session.cursor && session.questions.some(({ id }) => id === command.questionId);
  }
  return true;
}

export function confirmsTheoryCommand(session: TheorySession, command: TheoryCommand) {
  switch (command.kind) {
    case "answer": return theoryFeedbackFor(session, command.questionId)?.optionId === command.optionId;
    case "cursor": return session.cursor === command.questionId;
    case "pause": return session.status === "paused";
    case "resume": return session.status === "active";
    case "finish": return session.status === "finished";
  }
}
