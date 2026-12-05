require("./simulation-test-loader.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { theoryResultTotals, simulationResultTotals, validPracticeResult } = require("../src/features/learning-intelligence/practice-result/practice-result.ts");
const { readPracticeExecution, createPracticeResultReader } = require("../src/features/learning-intelligence/practice-result/practice-result-source.ts");
const { ResumePracticeCard } = require("../src/features/learning-intelligence/practice-result/resume-practice-card.tsx");
const { TheoryResultSummary, TheoryResultReview } = require("../src/features/learning-intelligence/practice-result/theory-practice-result.tsx");
const { SimulationResultSummary, SimulationResultReview } = require("../src/features/learning-intelligence/practice-result/simulation-practice-result.tsx");
const { RecommendationPreviewView } = require("../src/features/learning-intelligence/recommendations/recommendation-preview.tsx");

const scope = { userId: "learner", licenseClass: "B", domain: "theory" };
const identity = { scope, executionId: "execution-1", resultId: "result-1" };
const questions = Array.from({ length: 10 }, (_, i) => ({
  id: String(i + 1), text: "Câu hỏi từ nguồn", outcome: i < 7 ? "correct" : i < 9 ? "wrong" : "unanswered",
  options: [{ id: "a", label: "A", text: "Phương án A" }, { id: "b", label: "B", text: "Phương án B" }],
  selectedId: i < 7 ? "a" : i < 9 ? "b" : undefined, correctId: "a",
}));
const theory = { ...identity, domain: "theory", title: "Luyện tập", status: "finished", questions };
const simulation = {
  ...identity, scope: { ...scope, domain: "simulation" }, domain: "simulation", status: "ended", title: "Playlist",
  items: [...[5, 4, 3, 2, 4].map((score, index) => ({
    id: String(index), title: "Video " + index, outcome: { score, reaction: "IN_WINDOW" },
  })), { id: "error", title: "Video lỗi", outcome: null, replayUrl: "/unconfirmed.mp4" }],
};
const finished = { scope, executionId: identity.executionId, status: "finished", readableResultId: identity.resultId };
const signal = () => new AbortController().signal;
const render = (Component, props) => renderToStaticMarkup(createElement(Component, props));

test("theory counts unanswered separately and uses the whole test for correct percentage", () => {
  assert.deepEqual(theoryResultTotals(questions), { total: 10, correct: 7, wrong: 2, unanswered: 1 });
  assert.match(render(TheoryResultSummary, { result: theory }), /70% đúng trên tổng số câu/);
  const review = render(TheoryResultReview, { result: theory });
  assert.match(review, /Chưa trả lời \(1\)/);
  assert.match(review, /Câu 10 · Chưa trả lời/);
  assert.doesNotMatch(review, /Kỹ năng trong bài luyện/);
});

test("simulation averages confirmed scores; unscored items have no score or replay", () => {
  assert.deepEqual(simulationResultTotals(simulation.items), { scored: 5, total: 6, average: 3.6 });
  assert.match(render(SimulationResultSummary, { result: simulation }), /3,6\/5/);
  const review = render(SimulationResultReview, { result: simulation });
  assert.match(review, /Chưa có kết quả/);
  assert.doesNotMatch(review, /0\/5|unconfirmed\.mp4|Xem lại video/);
  assert.deepEqual(simulationResultTotals([{ outcome: { score: 0 } }, { outcome: null }]),
    { scored: 1, total: 2, average: 0 });
});

test("resume lookups use the existing execution ID and refuse a different account, domain or execution", async () => {
  const active = { scope, executionId: identity.executionId, title: "Phiên đã lưu", status: "active", cursorLabel: "Câu 4/10" };
  const reader = async (requestScope, id) => {
    assert.deepEqual(requestScope, scope);
    assert.equal(id, identity.executionId);
    return active;
  };
  const result = await readPracticeExecution(reader, scope, identity.executionId, signal());
  assert.match(render(ResumePracticeCard, { scope, state: result }), /href="\/practice\/ai\/executions\/execution-1"/);
  assert.match(render(ResumePracticeCard, { scope, state: finished }), /execution-1\/result/);
  assert.match(render(ResumePracticeCard, { scope, state: { ...finished, readableResultId: undefined } }), /Về trung tâm học tập AI/);
  await assert.rejects(readPracticeExecution(async () => ({ ...active, executionId: "wrong" }), scope, identity.executionId, signal()));
  for (const mismatch of [{ userId: "other" }, { licenseClass: "A1" }, { domain: "simulation" }]) {
    await assert.rejects(readPracticeExecution(async () => ({ ...active, scope: { ...scope, ...mismatch } }), scope, identity.executionId, signal()));
  }
});

test("pending resume in recommendation preview offers read-only reconciliation", () => {
  const html = render(RecommendationPreviewView, {
    scope, request: null, state: { kind: "unconfirmed" },
    resume: { state: { scope, status: "START_PENDING" }, onCheck: assert.fail },
  });
  assert.match(html, /Đang khôi phục phiên luyện|Kiểm tra lại/);
  assert.doesNotMatch(html, /Bắt đầu luyện|Chuẩn bị bài luyện/);
});

test("source result requires confirmed execution ownership and result reference", async () => {
  const reader = (execution, result = theory) => createPracticeResultReader(scope, identity.executionId, {
    readExecution: async () => execution,
    readResult: async (_scope, executionId, resultId) => {
      assert.equal(executionId, identity.executionId);
      assert.equal(resultId, identity.resultId);
      return result;
    },
  });
  assert.equal(await reader(finished).read(signal()), theory);
  assert.equal(await reader({ ...finished, status: "active" }).read(signal()), null);
  assert.equal(await reader({ ...finished, readableResultId: undefined }).read(signal()), null);
  assert.equal(await reader(finished, { ...theory, resultId: "another" }).read(signal()), null);
  assert.equal(validPracticeResult({ ...simulation, items: [{ id: "bad", outcome: { score: 8, reaction: "UNKNOWN" } }] }, simulation), false);
});

test("sync retains source result and invalidates only after required application in the same scope", async () => {
  const invalidations = [];
  let synced = { ...identity, state: "EVIDENCE_READY", allRequiredApplied: false };
  const reader = createPracticeResultReader(scope, identity.executionId, {
    readExecution: async () => finished,
    readResult: async () => theory,
    readSync: async () => synced,
    invalidateProgress: (current) => invalidations.push(current),
  });
  assert.equal(await reader.sync(identity.resultId, signal()), "EVIDENCE_READY");
  synced = { ...synced, state: "APPLIED" };
  assert.equal(await reader.sync(identity.resultId, signal()), "RECONCILIATION_REQUIRED");
  assert.deepEqual(invalidations, []);
  synced = { ...synced, allRequiredApplied: true, scope: { ...scope, licenseClass: "A1" } };
  await assert.rejects(reader.sync(identity.resultId, signal()));
  assert.equal(await reader.read(signal()), theory);
  synced = { ...synced, scope };
  assert.equal(await reader.sync(identity.resultId, signal()), "APPLIED");
  assert.equal(await reader.sync(identity.resultId, signal()), "APPLIED");
  assert.deepEqual(invalidations, [scope]);
});
