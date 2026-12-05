require("./simulation-test-loader.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  learningWorkspaceHref,
  readLearningLocation,
} = require("../src/features/learning-intelligence/workspace/learning-navigation.ts");

test("overview links retain their domain and target section", () => {
  assert.equal(learningWorkspaceHref("theory"), "/practice/ai");
  assert.equal(learningWorkspaceHref("simulation", "plan"), "/practice/ai?domain=simulation&section=plan");
  assert.deepEqual(readLearningLocation(new URLSearchParams("domain=simulation&section=reviews"), true), {
    domain: "simulation",
    section: "reviews",
  });
});

test("unavailable domains and unrecognized sections resolve to valid workspace positions", () => {
  assert.deepEqual(readLearningLocation(new URLSearchParams("domain=simulation&section=external"), false), {
    domain: "theory",
    section: "overview",
  });
  assert.deepEqual(readLearningLocation(new URLSearchParams("domain=missing&section=profile"), true), {
    domain: "theory",
    section: "profile",
  });
});
