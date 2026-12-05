require("./simulation-test-loader.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const {
  canChangeStudyPlan, confirmsStudyPlanAction, dueReviewAction, localDateAt, reviewGroups,
  studyActivityAction, studyPlanTotals, validReviewSchedule, validStudyPlan,
} = require("../src/features/learning-intelligence/study-schedule/study-schedule.ts");
const { writeStudyPlan } = require("../src/features/learning-intelligence/study-schedule/study-schedule-source.ts");
const { StudyPlanPage } = require("../src/features/learning-intelligence/study-schedule/study-plan-page.tsx");
const { ReviewSchedulePage } = require("../src/features/learning-intelligence/study-schedule/review-schedule-page.tsx");

const scope = { userId: "learner", licenseClass: "B" };
const a1 = { ...scope, licenseClass: "A1" };
const capability = { simulationEnabled: true, simulationReady: true };
const single = { simulationEnabled: false, simulationReady: false };
const calendar = { scope, localDate: "2026-12-04", timezone: "Asia/Ho_Chi_Minh" };
const ready = { id: "a3", title: "Bài luyện nhận diện nguy hiểm", domain: "simulation", status: "ready",
  estimatedMinutes: 10, canOpen: true, canSkip: true };
const active = { ...ready, id: "a2", title: "Củng cố quy tắc giao thông", domain: "theory", status: "active",
  execution: { status: "active", executionId: "exec-2", cursorLabel: "Câu 4/10" } };
const completed = { ...active, id: "a1", title: "Ôn tập biển báo", estimatedMinutes: 5, status: "completed",
  execution: { status: "completed", executionId: "exec-1", resultReadable: true } };
const plan = {
  ...calendar, revision: "r1", goal: { dailyMinutes: 25, timezone: calendar.timezone },
  goalOptions: { minutes: [15, 25, 30], timezones: [calendar.timezone] }, canGenerate: false,
  plan: { revision: "p1", budgetMinutes: 25, activities: [completed, active, ready], canReplan: true },
};
const theoryOnly = {
  ...plan, scope: a1, goal: { ...plan.goal, dailyMinutes: 15 },
  plan: { ...plan.plan, budgetMinutes: 15, activities: [
    { ...active, status: "ready", execution: undefined }, { ...completed, status: "ready", execution: undefined },
  ] },
};
const review = {
  id: "skill-review", title: "Quy tắc nhường đường", domain: "theory", dueAt: "2026-12-03T17:00:00Z", canOpen: true,
};

function renderPlan(snapshot, capability) {
  return renderToStaticMarkup(createElement(StudyPlanPage, {
    snapshot, capability, phase: "ready", onCheck: assert.fail, onChange: assert.fail,
  }));
}

test("plan exhibits the source order, accurate budget and one primary resume action", () => {
  assert.equal(validStudyPlan(plan, scope, capability), true);
  assert.equal(validStudyPlan({ ...plan, plan: { ...plan.plan, budgetMinutes: 24 } }, scope, capability), false);
  assert.deepEqual(studyPlanTotals(plan.plan.activities), { done: 1, total: 3, theory: 15, simulation: 10, planned: 25 });
  const html = renderPlan(plan, capability);
  assert.match(html, /1\/3/);
  assert.match(html, /Lý thuyết 15 phút · Mô phỏng 10 phút/);
  assert.match(html, /Tiếp tục luyện/);
  assert.ok(html.indexOf(completed.title) < html.indexOf(active.title) && html.indexOf(active.title) < html.indexOf(ready.title));
});

test("single-domain plan has no domain controls or allocation and respects simulation readiness", () => {
  assert.equal(validStudyPlan(theoryOnly, a1, single), true);
  assert.equal(validStudyPlan(plan, scope, single), false);
  const html = renderPlan(theoryOnly, single);
  assert.match(html, /0\/2/);
  assert.match(html, /15 phút/);
  assert.doesNotMatch(html, /Lọc nội dung học|Phân bổ thời lượng|Mô phỏng/);
  assert.equal(studyActivityAction(ready, { simulationEnabled: true, simulationReady: false }), null);
});

test("without a goal offer setup, and require an explicit generate command once a goal exists", () => {
  const noGoal = { ...plan, plan: null, goal: null, canGenerate: true };
  assert.match(renderPlan(noGoal, single), /Thiết lập mục tiêu/);
  assert.doesNotMatch(renderPlan(noGoal, single), /Tạo kế hoạch hôm nay/);
  assert.equal(canChangeStudyPlan(noGoal, { kind: "generate" }), false);
  const noPlan = { ...noGoal, goal: plan.goal };
  assert.match(renderPlan(noPlan, capability), /Tạo kế hoạch hôm nay/);
  assert.equal(canChangeStudyPlan(noPlan, { kind: "generate" }), true);
  assert.equal(canChangeStudyPlan(noGoal, { kind: "save-goal", goal: { dailyMinutes: 12, timezone: calendar.timezone } }), false);
});

test("plan writes use the current revision, skip only before start and keep skipped out of completion", async () => {
  const commands = [];
  const source = {
    async changePlan(_scope, command) {
      commands.push(command);
      return { ...plan, revision: "r2", plan: { ...plan.plan, revision: "p2", activities: [
        completed, active, { ...ready, status: "skipped" },
      ] } };
    },
  };
  const signal = new AbortController().signal;
  assert.equal(await writeStudyPlan(source, scope, capability, plan, { kind: "skip", itemId: active.id }, signal), null);
  const action = { kind: "skip", itemId: ready.id };
  const updated = await writeStudyPlan(source, scope, capability, plan, action, signal);
  await writeStudyPlan(source, scope, capability, plan, action, signal);
  assert.equal(commands[0].revision, "r1");
  assert.equal(commands[0].planRevision, "p1");
  assert.equal(commands[0].operationId, commands[1].operationId);
  assert.equal(studyPlanTotals(updated.plan.activities).done, 1);
  assert.equal(canChangeStudyPlan(updated, action), false);
});

test("replan preserves started activities and existing results and requires changed source revision", () => {
  const replan = { kind: "replan" };
  assert.equal(confirmsStudyPlanAction(plan, plan, replan), false);
  const updated = { ...plan, revision: "r2", plan: { ...plan.plan, revision: "p2", activities: [completed, active] } };
  assert.equal(confirmsStudyPlanAction(plan, updated, replan), true);
  assert.equal(confirmsStudyPlanAction(plan, { ...updated, plan: { ...updated.plan, activities: [completed] } }, replan), false);
  const pending = { ...active, status: "sync-pending", execution: { status: "sync-pending", executionId: "x", resultReadable: true } };
  assert.equal(studyPlanTotals([completed, pending]).done, 1);
  assert.equal(studyActivityAction(pending, capability).label, "Xem kết quả");
});

test("review dates come from the source timezone and future items stay outside the due schedule", () => {
  assert.equal(localDateAt(review.dueAt, calendar.timezone), "2026-12-04");
  assert.equal(localDateAt(review.dueAt, "America/Los_Angeles"), "2026-12-03");
  const overdue = { ...review, id: "older", dueAt: "2026-12-03T16:59:59Z" };
  const future = { ...review, id: "later", dueAt: "2026-12-04T17:00:00Z" };
  const snapshot = { ...calendar, items: [review, overdue, future] };
  assert.equal(validReviewSchedule(snapshot, scope), true);
  assert.equal(validReviewSchedule({ ...snapshot, timezone: "Malformed/Zone" }, scope), false);
  assert.deepEqual(reviewGroups(snapshot, capability), { overdue: [overdue], today: [review], total: 2 });
});

test("review actions keep the due target, continue an existing session and keep pending receipts visible", () => {
  const action = dueReviewAction(review, capability);
  const url = new URL(action.href, "https://fixture.invalid");
  assert.equal(url.searchParams.get("goal"), "REVIEW_DUE");
  assert.equal(url.searchParams.get("target"), "review");
  assert.equal(url.searchParams.get("targetId"), review.id);
  const pending = { ...review, execution: { status: "sync-pending", executionId: "exec-review", resultReadable: true } };
  assert.equal(dueReviewAction(pending, capability).href, "/practice/ai/executions/exec-review/result");
  assert.equal(dueReviewAction({ ...pending, execution: { status: "checking" } }, capability), null);
  const snapshot = { ...calendar, items: [pending] };
  assert.equal(reviewGroups(snapshot, single).total, 1);
  const html = renderToStaticMarkup(createElement(ReviewSchedulePage, { snapshot, capability: single }));
  assert.match(html, /Đang cập nhật kết quả ôn tập/);
  assert.doesNotMatch(html, /Ôn tập ngay|Lọc nội dung học/);
});
