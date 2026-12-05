require("./simulation-test-loader.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { createElement: h } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { createProposalStarter } = require("../src/features/learning-intelligence/recommendations/start-practice-proposal.ts");
const { RecommendationPreviewView } = require("../src/features/learning-intelligence/recommendations/recommendation-preview.tsx");
const {
  readRecommendationRequest, recommendationHref, recommendationReturn,
} = require("../src/features/learning-intelligence/recommendations/recommendation-navigation.ts");

const scope = { userId: "learner-a", licenseClass: "B", domain: "simulation" };
const request = { goal: "REINFORCEMENT", target: { kind: "skill", id: "risk-1" } };
const context = { scope, request, releaseId: "release-1" };
const preview = {
  context, domain: "simulation", goal: "REINFORCEMENT", title: "Kỹ năng mẫu",
  itemCount: 2, durationMinutes: 5, shortfall: 1, reasons: ["REINFORCEMENT"],
  scenarios: [
    { id: "scene-b", title: "Tình huống B", scoreWindow: "hazard-secret", videoUrl: "/restricted/video" },
    { id: "scene-a", title: "Tình huống A" },
  ],
};
const now = Date.parse("2026-12-04T08:00:00Z");
const proposal = { id: "proposal-1", preview, validity: { status: "ready", expiresAt: "2026-12-04T09:00:00Z" } };

function createHarness({ first, reconcile } = {}) {
  const records = new Map();
  const calls = [];
  const port = {
    readRecord: (key) => records.get(key),
    writeRecord: (key, record) => records.set(key, record),
    start: async (id, key) => {
      calls.push(["start", id, key]);
      const count = calls.filter(([operation]) => operation === "start").length;
      return first && count === 1 ? first() : { status: "started", executionId: "execution-1" };
    },
    reconcile: async (id, key) => {
      calls.push(["reconcile", id, key]);
      return reconcile?.() ?? { status: "not-started" };
    },
  };
  const starter = () => createProposalStarter(port, () => "stable-key", () => now);
  return { starter, calls };
}

test("recommendation links preserve the exact skill, goal and safe return context", () => {
  const query = {
    request,
    origin: { kind: "profile", skillId: "risk-1", filters: { query: "giao lộ", status: "all", sort: "name" } },
    proposalId: "proposal-1",
  };
  const url = new URL(recommendationHref("simulation", query), "http://localhost");
  assert.equal(url.pathname, "/practice/ai/recommendations/proposal-1");
  assert.deepEqual(readRecommendationRequest(url.searchParams), request);
  const back = recommendationReturn(url.searchParams, "simulation");
  assert.match(back.href, /^\/practice\/ai\/profile\/risk-1\?/);
  assert.equal(new URL(back.href, "http://localhost").searchParams.get("q"), "giao lộ");
  assert.equal(readRecommendationRequest(new URLSearchParams("target=skill")), null);
  assert.equal(readRecommendationRequest(new URLSearchParams("goal=toString")), null);
  assert.equal(recommendationReturn(new URLSearchParams("from=https://invalid.example"), "theory").href, "/practice/ai");
  assert.throws(() => recommendationHref("theory", { proposalId: "../outside" }));
});

test("preview renders locked server order and shortfall without leaking scoring or raw media", () => {
  const html = renderToStaticMarkup(h(RecommendationPreviewView, {
    scope, request, state: { kind: "preview", preview, releaseId: context.releaseId },
  }));
  assert.ok(html.indexOf("Tình huống B") < html.indexOf("Tình huống A"));
  assert.match(html, /Đề xuất còn thiếu 1 tình huống/);
  assert.doesNotMatch(html, /hazard-secret|restricted\/video|Bắt đầu luyện/);
});

test("theory preview displays server counts and requires preparation before start", () => {
  const theoryScope = { ...scope, domain: "theory" };
  const theory = { ...preview, context: { ...context, scope: theoryScope }, domain: "theory",
    groups: [{ goal: "REINFORCEMENT", count: 2 }], hiddenAnswers: "answers-not-for-preview" };
  const html = renderToStaticMarkup(h(RecommendationPreviewView, {
    scope: theoryScope, request, state: { kind: "preview", preview: theory, releaseId: context.releaseId, onPrepare: () => {} },
  }));
  assert.match(html, /Chuẩn bị bài luyện/);
  assert.match(html, /Nội dung bài luyện/);
  assert.doesNotMatch(html, /answers-not-for-preview|Bắt đầu luyện/);
});

test("a pending start is shared between clicks and a consumed proposal returns its existing session", async () => {
  const harness = createHarness();
  const start = harness.starter();
  const first = start(proposal, context);
  const second = start(proposal, context);
  assert.equal(first, second);
  assert.deepEqual(await second, { status: "started", executionId: "execution-1" });
  assert.deepEqual(await start({ ...proposal, validity: { status: "consumed", executionId: "existing" } }, context),
    { status: "started", executionId: "existing" });
  assert.deepEqual(harness.calls, [["start", "proposal-1", "stable-key"]]);
});

test("timeout is reconciled and any confirmed retry reuses the stored key", async () => {
  const harness = createHarness({ first: () => { throw new Error("timeout"); } });
  assert.deepEqual(await harness.starter()(proposal, context), { status: "pending" });
  assert.deepEqual(await harness.starter()(proposal, context), { status: "started", executionId: "execution-1" });
  assert.deepEqual(harness.calls, [
    ["start", "proposal-1", "stable-key"], ["reconcile", "proposal-1", "stable-key"], ["start", "proposal-1", "stable-key"],
  ]);
});

test("pending reconciliation never creates another execution", async () => {
  const harness = createHarness({ first: () => ({ status: "pending" }), reconcile: () => ({ status: "pending" }) });
  const start = harness.starter();
  await start(proposal, context);
  assert.deepEqual(await start(proposal, context), { status: "pending" });
  assert.deepEqual(harness.calls.map(([operation]) => operation), ["start", "reconcile"]);
});

test("scope, release, target, invalid content and expiry are checked before POST", async () => {
  const harness = createHarness();
  const start = harness.starter();
  for (const changed of [
    { ...context, releaseId: "other-release" },
    { ...context, scope: { ...scope, userId: "learner-b" } },
    { ...context, request: { ...request, target: { kind: "skill", id: "risk-2" } } },
  ]) assert.deepEqual(await start(proposal, changed), { status: "unavailable" });
  assert.deepEqual(await start({ ...proposal, preview: { ...preview, itemCount: 3 } }, context), { status: "unavailable" });
  assert.deepEqual(await start({ ...proposal, validity: { status: "ready", expiresAt: "2026-12-04T07:00:00Z" } }, context), { status: "expired" });
  assert.deepEqual(harness.calls, []);
});
