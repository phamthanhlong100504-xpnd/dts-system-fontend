require("./simulation-test-loader.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { createElement: h } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { theoryProgress, validTheorySession } = require("../src/features/learning-intelligence/theory-practice/theory-session.ts");
const { createTheorySessionController } = require("../src/features/learning-intelligence/theory-practice/theory-session-controller.ts");
const { QuestionSessionShell } = require("../src/features/practice/components/question-session/question-session-shell.tsx");
const { TheoryPracticeSession } = require("../src/features/learning-intelligence/theory-practice/theory-practice-session.tsx");

const identity = {
  executionId: "execution-1", sourceSessionId: "source-1",
  scope: { userId: "learner-1", licenseClass: "B", domain: "theory" },
};
const questions = [
  { id: "q2", text: "Câu hỏi thứ nhất", explanation: "unsafe-hidden-explanation",
    options: [{ id: "b", text: "Phương án B" }, { id: "a", text: "Phương án A" }] },
  { id: "q1", text: "Câu hỏi thứ hai",
    options: [{ id: "first", text: "Phương án 1" }, { id: "second", text: "Phương án 2" }] },
];
const initial = {
  ...identity, revision: "1", title: "Bài luyện thử", status: "active",
  questions, cursor: "q2", feedback: {},
};
const answer = { kind: "answer", questionId: "q2", optionId: "b" };

const confirmed = {
  ...initial, revision: "2",
  feedback: { q2: { optionId: "b", outcome: "wrong", correctOptionId: "a", explanation: "Giải thích từ Practice" } },
};

function harness(options = {}) {
  const calls = [];
  const controller = createTheorySessionController(options.initial ?? initial, identity, {
    send: (command) => {
      calls.push(["send", command]);
      return options.send?.(command) ?? Promise.resolve({ status: "confirmed", session: confirmed });
    },
    reconcile: (command) => {
      calls.push(["reconcile", command]);
      return options.reconcile?.(command) ?? Promise.resolve({ status: "confirmed", session: confirmed });
    },
  }, options.current ?? (() => true), () => "operation-key");
  return { calls, controller };
}

test("theory view preserves option order and never displays unconfirmed explanations", () => {
  const { controller } = harness();
  const html = renderToStaticMarkup(h(TheoryPracticeSession, { controller }));
  assert.ok(html.indexOf("Phương án B") < html.indexOf("Phương án A"));
  assert.match(html, /Câu hỏi thứ nhất/);
  assert.doesNotMatch(html, /unsafe-hidden-explanation|Chưa chính xác|Đáp án đúng|<main/);
  assert.match(renderToStaticMarkup(h(QuestionSessionShell, null, "Phiên luyện thường")), /<main/);
});

test("duplicate answer is suppressed and only Practice feedback changes progress", async () => {
  let acknowledge;
  const { calls, controller } = harness({ send: () => new Promise((resolve) => { acknowledge = resolve; }) });
  const pending = controller.execute(answer);
  await controller.execute(answer);
  assert.equal(calls.length, 1);
  assert.deepEqual(theoryProgress(controller.getSnapshot().session), { correct: 0, wrong: 0, answered: 0, unanswered: 2 });
  acknowledge({ status: "confirmed", session: confirmed });
  await pending;
  assert.deepEqual(theoryProgress(controller.getSnapshot().session), { correct: 0, wrong: 1, answered: 1, unanswered: 1 });
  await controller.execute(answer);
  assert.equal(calls.length, 1);
  const html = renderToStaticMarkup(h(TheoryPracticeSession, { controller }));
  assert.match(html, /Giải thích từ Practice/);
  assert.match(html, /Câu 2, chưa trả lời/);
});

test("timeout blocks further sends and reconciliation uses the exact original operation", async () => {
  const { calls, controller } = harness({ send: async () => { throw new Error("timeout"); } });
  await controller.execute(answer);
  assert.equal(controller.getSnapshot().phase, "unconfirmed");
  await controller.execute({ kind: "finish" });
  assert.equal(calls.length, 1);
  await controller.check();
  assert.deepEqual(calls[0][1], calls[1][1]);
  assert.equal(calls[1][0], "reconcile");
  assert.equal(controller.getSnapshot().phase, "ready");
});

test("a response without proof of the command stays unconfirmed", async () => {
  const { controller } = harness({ send: async () => ({ status: "confirmed", session: initial }) });
  await controller.execute(answer);
  assert.equal(controller.getSnapshot().phase, "unconfirmed");
});

test("cursor, pause, resume and finish follow confirmed source snapshots", async () => {
  const { controller } = harness({
    send: async ({ command, revision }) => {
      const statuses = { pause: "paused", resume: "active", finish: "finished" };
      return { status: "confirmed", session: {
        ...initial, cursor: "q1", revision: String(Number(revision) + 1),
        status: statuses[command.kind] ?? "active",
      } };
    },
  });
  await controller.execute({ kind: "cursor", questionId: "q1" });
  assert.equal(controller.getSnapshot().session.cursor, "q1");
  await controller.execute({ kind: "pause" });
  assert.equal(controller.getSnapshot().session.status, "paused");
  await controller.execute({ kind: "resume" });
  assert.equal(controller.getSnapshot().session.status, "active");
  await controller.execute({ kind: "finish" });
  assert.equal(controller.getSnapshot().session.status, "finished");
  assert.equal(theoryProgress(controller.getSnapshot().session).unanswered, 2);
});

test("changed scope and reordered questions are refused", async () => {
  let current = true;
  let acknowledge;
  const { controller } = harness({
    current: () => current,
    send: () => new Promise((resolve) => { acknowledge = resolve; }),
  });
  const operation = controller.execute(answer);
  current = false;
  acknowledge({ status: "confirmed", session: confirmed });
  await operation;
  assert.equal(controller.getSnapshot().phase, "unavailable");

  const reordered = harness({
    send: async () => ({ status: "confirmed", session: { ...confirmed, questions: [...questions].reverse() } }),
  });
  await reordered.controller.execute(answer);
  assert.equal(reordered.controller.getSnapshot().phase, "unavailable");
});

test("feedback on questions or options outside the locked session is rejected", () => {
  assert.equal(validTheorySession({ ...initial, feedback: { q9: { optionId: "a", outcome: "correct" } } }), false);
  assert.equal(validTheorySession({ ...initial, feedback: { q2: { optionId: "outside", outcome: "correct" } } }), false);
});
