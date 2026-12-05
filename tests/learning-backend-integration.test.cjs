require("./simulation-test-loader.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { learningIntelligenceApi: api } = require("../src/features/learning-intelligence/learning-intelligence-service.ts");
const { readLearningProfile } = require("../src/features/learning-intelligence/profile/learning-profile-api.ts");
const { fullStudySchedule, theoryStudySchedule } = require("../src/features/learning-intelligence/study-schedule/study-schedule-api.ts");
const { canChangeStudyPlan } = require("../src/features/learning-intelligence/study-schedule/study-schedule.ts");
const { writeStudyPlan } = require("../src/features/learning-intelligence/study-schedule/study-schedule-source.ts");

const scope = { userId: "learner", licenseClass: "B" };
const signal = new AbortController().signal;

test("profile reads the selected domain and presents actual skill metrics", async (t) => {
  t.mock.method(api, "get", async (path, options) => {
    assert.equal(path, "/me/profile");
    assert.deepEqual(options, { params: { licenseClass: "B", domain: "THEORY" }, signal });
    return {
      domain: "THEORY", licenseClass: "B", availability: "AVAILABLE", releaseId: "release", revision: 3, cutoff: 0,
      asOf: "2026-12-05T00:00:00Z",
      skills: [{ id: "skill", name: "Biển báo", metrics: {
        assessment_status: "ON_TRACK", confidence_level: "HIGH", trend_status: "UNDETERMINED",
        performance_estimate: 0.8, eligible_count: 8, distinct_count: 5, attempt_count: 6,
        correct_count: 4, incorrect_count: 2,
      } }],
    };
  });
  const state = await readLearningProfile({ ...scope, domain: "theory" }, signal);
  assert.equal(state.status, "ready");
  assert.equal(state.snapshot.cutoff, "0");
  assert.equal(state.snapshot.statusCounts.ON_TRACK, 1);
  assert.equal(state.snapshot.coverage, undefined);
  assert.deepEqual(state.snapshot.skills[0].theory.counts, { correct: 4, incorrect: 2 });
});

test("review distinguishes an unavailable simulation scope from an empty theory schedule", async (t) => {
  t.mock.method(api, "get", async (path, { params }) => {
    assert.equal(path, "/me/reviews/due");
    return {
      ...params, availability: params.domain === "THEORY" ? "AVAILABLE" : "SIMULATION_SCOPE_UNVERIFIED", items: [],
    };
  });
  const review = await fullStudySchedule.readReviews(scope, signal);
  assert.deepEqual(review.items, []);
  assert.deepEqual(review.unavailableDomains, ["simulation"]);
});

test("skipping a ready activity sends the revision and confirms the returned plan", async (t) => {
  const item = { id: "item-1", domain: "THEORY", goal: "REVIEW_DUE", status: "READY",
    estimatedMinutes: 10, requestedCount: 5, executionId: null };
  let current;
  const plan = { id: "plan-1", planDate: "2026-12-05", timezone: "Asia/Ho_Chi_Minh",
    dailyMinutes: 25, revision: 1, items: [item] };
  current = plan;
  t.mock.method(api, "get", async (url) => url === "/me/study-goal"
    ? { licenseClass: "B", goal: null, minimumDailyMinutes: 15, maximumDailyMinutes: 60 }
    : current);
  t.mock.method(api, "post", async (path, body, options) => {
    assert.equal(path, "/me/plans/plan-1/items/item-1/skip");
    assert.deepEqual(body, { expectedRevision: 1 });
    assert.equal(options.signal, signal);
    current = { ...plan, revision: 2, items: [{ ...item, status: "SKIPPED" }] };
    return current;
  });
  const before = await theoryStudySchedule.readPlan(scope, signal);
  assert.equal(before.goal, null);
  const after = await writeStudyPlan(theoryStudySchedule, scope, { simulationEnabled: false, simulationReady: false },
    before, { kind: "skip", itemId: item.id }, signal);
  assert.equal(after.plan.activities[0].status, "skipped");
});

const { loadRecommendation } = require("../src/features/learning-intelligence/recommendations/recommendation-api.ts");
const { startLearningExecution, readTheorySync, readLearningSimulationResult, reconcileLearningSimulationItem } =
  require("../src/features/learning-intelligence/execution/learning-execution-api.ts");
const { practiceApi } = require("../src/lib/api/index.ts");
const { ApiError } = require("../src/lib/api/envelope.ts");

const proposalId = "4e2dc667-c893-40da-a78c-cb70329518a9";
const executionId = "4e2dc667-c893-40da-a78c-cb70329518a0";
const skillId = "3f2dc667-c893-40da-a78c-cb70329518a9";

test("due review resolves the schedule to its skill before previewing the recommendation", async (t) => {
  t.mock.method(api, "get", async (path, { params }) => {
    if (path === "/me/reviews/due") return { items: [{ scheduleId: "due-1", skillId }] };
    assert.equal(path, "/me/recommendations");
    assert.equal(params.targetSkillId, skillId);
    assert.equal(params.goal, "REVIEW_DUE");
    return { status: "PREVIEW", releaseId: "release", items: [{ goal: "REVIEW_DUE" }], estimatedDurationMs: 60_000 };
  });
  const view = await loadRecommendation({ ...scope, domain: "theory" },
    { goal: "REVIEW_DUE", target: { kind: "review", id: "due-1" } }, undefined, signal);
  assert.equal(view.kind, "preview");
  assert.deepEqual(view.preview.groups, [{ goal: "REVIEW_DUE", count: 1 }]);
});

test("execution start and reconciliation preserve proposal, session and operation identities", async (t) => {
  const execution = { executionId, proposalId, status: "IN_PROGRESS", sourceSessionId: executionId };
  t.mock.method(api, "post", async (path, body, config) => {
    if (path.endsWith("/start")) {
      assert.equal(path, "/me/recommendations/" + proposalId + "/start");
      assert.equal(config.headers["Idempotency-Key"], "retry-key");
      assert.equal(body.licenseClass, "B");
      return execution;
    }
    assert.equal(path, "/me/executions/" + executionId + "/reconcile");
    return { executionId, sourceSessionId: executionId, syncStatus: "APPLIED" };
  });
  t.mock.method(api, "get", async () => ({ executionId, sourceSessionId: executionId, syncStatus: "PENDING" }));
  assert.equal((await startLearningExecution({ ...scope, domain: "theory" }, proposalId, "retry-key", signal)).executionId, executionId);
  assert.equal((await readTheorySync(execution, signal)).syncStatus, "APPLIED");
});

test("simulation can wait for a Practice result, then reconcile only the matching attempt", async (t) => {
  const item = { itemId: proposalId, scenarioId: skillId, attemptId: executionId };
  let complete = false;
  t.mock.method(practiceApi, "get", async (path) => {
    assert.equal(path, "/v1/simulations/attempts/" + executionId + "/result");
    if (!complete) throw new ApiError("Not ready", 409, "SIMULATION_RESULT_NOT_READY");
    return { attemptId: executionId, scenarioId: skillId, score: 4 };
  });
  assert.equal(await readLearningSimulationResult(item, signal), null);
  complete = true;
  assert.equal((await readLearningSimulationResult(item, signal)).score, 4);
  t.mock.method(api, "post", async () => ({ executionId, itemId: item.itemId, attemptId: "wrong" }));
  await assert.rejects(reconcileLearningSimulationItem(executionId, item, signal), /mismatch/);
});

test("goal save, generate and replan use the server revisions", async (t) => {
  let goal = null;
  let plan = null;
  t.mock.method(api, "get", async (path) => path.endsWith("study-goal")
    ? { licenseClass: "B", goal, minimumDailyMinutes: 15, maximumDailyMinutes: 60 } : plan);
  t.mock.method(api, "put", async (path, body) => {
    assert.equal(path, "/me/study-goal");
    assert.equal(body.expectedRevision, 0);
    assert.equal(body.dailyMinutes, 20);
    goal = { ...body, revision: 1 };
  });
  t.mock.method(api, "post", async (path, body) => {
    assert.equal(path, "/me/plans/today/generate");
    assert.equal(body.expectedRevision, plan?.revision ?? 0);
    plan = { id: "plan-1", planDate: new Intl.DateTimeFormat("sv-SE", { timeZone: goal.timezone }).format(new Date()),
      timezone: goal.timezone, dailyMinutes: goal.dailyMinutes, revision: body.expectedRevision + 1, status: "PLANNED", items: [] };
  });
  const capability = { simulationEnabled: false, simulationReady: false };
  const before = await theoryStudySchedule.readPlan(scope, signal);
  const goalAction = (dailyMinutes) => ({
    kind: "save-goal", goal: { dailyMinutes, timezone: "Asia/Ho_Chi_Minh" },
  });
  assert.deepEqual(before.goalOptions.minuteRange, { min: 15, max: 60 });
  assert.equal(before.goalOptions.minutes.includes(20), false);
  for (const invalid of [14, 20.5, 61, NaN]) assert.equal(canChangeStudyPlan(before, goalAction(invalid)), false);
  for (const valid of [15, 20, 60]) assert.equal(canChangeStudyPlan(before, goalAction(valid)), true);
  const saved = await writeStudyPlan(theoryStudySchedule, scope, capability, before, goalAction(20), signal);
  assert.equal(saved.goal.dailyMinutes, 20);
  assert.equal(saved.goalRevision, 1);
  const generated = await writeStudyPlan(theoryStudySchedule, scope, capability, saved, { kind: "generate" }, signal);
  assert.equal(generated.plan.revision, "plan-1:1");
  assert.equal(generated.plan.budgetMinutes, 20);
  const replanned = await writeStudyPlan(theoryStudySchedule, scope, capability, generated, { kind: "replan" }, signal);
  assert.equal(replanned.plan.revision, "plan-1:2");
});
