require("./simulation-test-loader.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  assessedEstimate, coverageRatio, matchesProfileScope, observedSimulationAverage,
  responseLabels, validBreakdown,
} = require("../src/features/learning-intelligence/profile/learning-profile.ts");
const {
  learningProfileHref, readProfileFilters, selectProfileSkills,
} = require("../src/features/learning-intelligence/profile/profile-navigation.ts");
const { learningWorkspaceHref } = require("../src/features/learning-intelligence/workspace/learning-navigation.ts");

const scope = { userId: "learner-a", licenseClass: "B", domain: "simulation" };

test("profile rejects other account, license and domain scopes", () => {
  const snapshot = { scope };
  assert.equal(matchesProfileScope(snapshot, scope), true);
  for (const other of [{ userId: "learner-b" }, { licenseClass: "C" }, { domain: "theory" }]) {
    assert.equal(matchesProfileScope(snapshot, { ...scope, ...other }), false);
  }
});

test("coverage with no applicable content is unknown, legitimate zero stays zero", () => {
  assert.equal(coverageRatio({ practiced: 0, available: 0 }), null);
  assert.equal(coverageRatio({ practiced: 0, available: 15 }), 0);
  assert.equal(coverageRatio({ practiced: 16, available: 15 }), null);
  assert.equal(coverageRatio({ practiced: 3, available: 4 }), 0.75);
});

test("unassessed skills and low confidence never display a prior estimate", () => {
  const estimate = 0.6;
  assert.equal(assessedEstimate({ status: "NOT_STARTED", confidence: "HIGH", estimate }), null);
  assert.equal(assessedEstimate({ status: "INSUFFICIENT_DATA", confidence: "MEDIUM", estimate }), null);
  assert.equal(assessedEstimate({ status: "ON_TRACK", confidence: "LOW", estimate }), null);
  assert.equal(assessedEstimate({ status: "ON_TRACK", confidence: null, estimate }), null);
  assert.equal(assessedEstimate({ status: "NEEDS_REINFORCEMENT", confidence: "MEDIUM", estimate }), estimate);
});

test("breakdown requires the same sampling window and denominator", () => {
  const counts = { IN_WINDOW: 2, EARLY: 0, LATE: 0, NO_RESPONSE: 1, UNKNOWN: 2 };
  const breakdown = { total: 5, windowId: "recent", counts };
  const keys = Object.keys(responseLabels);
  assert.equal(validBreakdown(breakdown, keys, "recent", 5), true);
  assert.equal(validBreakdown(breakdown, keys, "previous", 5), false);
  assert.equal(validBreakdown(breakdown, keys, "recent", 6), false);
  assert.equal(validBreakdown({ ...breakdown, counts: { ...counts, UNKNOWN: 0 } }, keys, "recent", 5), false);
  assert.equal(responseLabels.UNKNOWN, "Chưa xác định");
  assert.equal(observedSimulationAverage({ attempts: 5, windowId: "recent", average: 3 }), 3);
  assert.equal(observedSimulationAverage({ attempts: 0, windowId: "recent", average: 0 }), null);
});

test("profile routes retain domain and filters and search ignores Vietnamese diacritics", () => {
  const filters = { query: "duong", status: "NEEDS_REINFORCEMENT", sort: "name" };
  assert.equal(learningWorkspaceHref("simulation", "profile"), "/practice/ai/profile?domain=simulation");
  assert.equal(learningProfileHref("simulation", filters, "s/1"), "/practice/ai/profile/s%2F1?domain=simulation&q=duong&status=NEEDS_REINFORCEMENT&sort=name");
  assert.deepEqual(readProfileFilters(new URLSearchParams("q=duong&status=NEEDS_REINFORCEMENT&sort=name")), filters);
  const skills = [
    { id: "1", name: "Nhường đường", status: "NEEDS_REINFORCEMENT" },
    { id: "2", name: "Đường cao tốc", status: "ON_TRACK" },
    { id: "3", name: "Nhận diện biển báo", status: "NEEDS_REINFORCEMENT" },
  ];
  assert.deepEqual(selectProfileSkills(skills, filters).map(({ id }) => id), ["1"]);
  assert.deepEqual(selectProfileSkills(skills, { query: "", status: "all", sort: "priority" }).map(({ id }) => id), ["3", "1", "2"]);
});

test("profile renderer shows verified simulation breakdown without merging unknown responses", () => {
  const { createElement: h } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { AppRouterContext } = require("next/dist/shared/lib/app-router-context.shared-runtime");
  const { LearningProfileView } = require("../src/features/learning-intelligence/profile/learning-profile-view.tsx");
  const snapshot = {
    scope, releaseId: "release-fixture", revision: "1", asOf: "2026-11-01", cutoff: "2026-10-30",
    coverage: { practiced: 3, available: 8 },
    simulation: {
      windowId: "window", attempts: 2, average: 2,
      responses: { windowId: "window", total: 2, counts: { IN_WINDOW: 1, EARLY: 0, LATE: 0, NO_RESPONSE: 0, UNKNOWN: 1 } },
    },
    skillsComplete: true,
    skills: [{ id: "s-1", name: "Kỹ năng mẫu", estimate: 0.25, confidence: "LOW", status: "INSUFFICIENT_DATA", trend: null }],
  };
  const props = { scope, filters: { query: "", status: "all", sort: "priority" }, state: { status: "ready", snapshot } };
  const html = renderToStaticMarkup(h(AppRouterContext.Provider, { value: {} }, h(LearningProfileView, props)));
  assert.match(html, /Thời điểm phát hiện nguy hiểm/);
  assert.match(html, /Chưa xác định/);
  assert.match(html, /Kỹ năng mẫu/);
  assert.doesNotMatch(html, /Phân bố điểm các lượt luyện/);
});

test("skill detail hides low-confidence estimates and stale snapshots", () => {
  const { createElement: h } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { LearningProfileView } = require("../src/features/learning-intelligence/profile/learning-profile-view.tsx");
  const theoryScope = { ...scope, domain: "theory" };
  const props = { scope: theoryScope, skillId: "s-1", filters: { query: "", status: "all", sort: "priority" } };
  const snapshot = {
    scope: theoryScope, releaseId: "release-fixture", revision: "1", asOf: "2026-11-01", cutoff: "2026-10-30",
    skillsComplete: true,
    skills: [{ id: "s-1", name: "Kỹ năng mẫu", estimate: 0.25, confidence: "LOW", status: "INSUFFICIENT_DATA", trend: null }],
  };
  const detail = renderToStaticMarkup(h(LearningProfileView, { ...props, state: { status: "ready", snapshot } }));
  assert.match(detail, /Kỹ năng mẫu/);
  assert.match(detail, /Tin cậy thấp/);
  assert.doesNotMatch(detail, /25%|Kết quả trả lời/);
  const stale = renderToStaticMarkup(h(LearningProfileView, { ...props, state: { status: "stale", snapshot } }));
  assert.match(stale, /Hồ sơ đang chờ cập nhật/);
  assert.doesNotMatch(stale, /Kỹ năng mẫu/);
});
