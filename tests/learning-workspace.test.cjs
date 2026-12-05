require("./simulation-test-loader.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  learningScopeKey,
  normalizeLearningLicense,
  simulationAvailability,
} = require("../src/features/learning-intelligence/workspace/workspace-scope.ts");
const config = require("../next.config.ts").default;

test("learning data is keyed by learner, license and domain", () => {
  const scope = { userId: "learner-a", licenseClass: "B", domain: "theory" };
  const key = learningScopeKey(scope);

  assert.notDeepEqual(key, learningScopeKey({ ...scope, userId: "learner-b" }));
  assert.notDeepEqual(key, learningScopeKey({ ...scope, licenseClass: "A1" }));
  assert.notDeepEqual(key, learningScopeKey({ ...scope, domain: "simulation" }));
  assert.equal(normalizeLearningLicense(" a1 "), "A1");
  assert.equal(normalizeLearningLicense(null), null);
  assert.equal(normalizeLearningLicense("  "), null);
});

test("simulation support is separate from readiness and missing capability", () => {
  assert.equal(simulationAvailability({}), "unknown");
  assert.equal(simulationAvailability({ simulationEnabled: false, simulationReady: true }), "unsupported");
  assert.equal(simulationAvailability({ simulationEnabled: true, simulationReady: false }), "not-ready");
  assert.equal(simulationAvailability({ simulationEnabled: true, simulationReady: true }), "not-ready");
  assert.equal(simulationAvailability({
    simulationEnabled: true,
    simulationReady: true,
    simulationBankVersion: "published-bank",
  }), "ready");
});

test("local rewrites use only loopback and sanitize errors", async (t) => {
  const variableNames = ["NODE_ENV", "DTS_LOCAL_ONLY", "AI_SERVICE_URL", "GATEWAY_API_URL"];
  const original = Object.fromEntries(variableNames.map((name) => [name, process.env[name]]));
  t.after(() => {
    for (const name of variableNames) {
      if (original[name] === undefined) delete process.env[name];
      else process.env[name] = original[name];
    }
  });

  process.env.NODE_ENV = "development";
  delete process.env.DTS_LOCAL_ONLY;
  delete process.env.AI_SERVICE_URL;
  delete process.env.GATEWAY_API_URL;
  const rules = await config.rewrites();
  assert.deepEqual(rules.map((rule) => rule.destination), [
    "http://127.0.0.1:8091/api/learning-intelligence/:path*",
    "http://127.0.0.1:8888/api/:path*",
    "http://127.0.0.1:8888/question-images/:path*",
  ]);

  process.env.GATEWAY_API_URL = "http://user:example-pass@remote.invalid:8888";
  await assert.rejects(config.rewrites(), /^Error: GATEWAY_API_URL must be a loopback HTTP\(S\) origin in local mode\.$/);

  process.env.NODE_ENV = "production";
  process.env.DTS_LOCAL_ONLY = "1";
  process.env.GATEWAY_API_URL = "http://[::1]:8888/";
  process.env.AI_SERVICE_URL = "http://remote.invalid";
  await assert.rejects(config.rewrites(), /AI_SERVICE_URL must be a loopback/);

  process.env.AI_SERVICE_URL = "https://localhost:8091";
  const explicit = await config.rewrites();
  assert.equal(explicit[0].destination, "https://localhost:8091/api/learning-intelligence/:path*");
  assert.equal(explicit[1].destination, "http://[::1]:8888/api/:path*");
});

test("account and license changes abort pending learner reads and reject late responses", async (t) => {
  const { readForLearner } = require("../src/features/learning-intelligence/workspace/use-workspace.ts");
  const { useAuthStore } = require("../src/stores/auth-store.ts");
  useAuthStore.persist?.setOptions({
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  });

  for (const transition of [
    { accessToken: null, user: null },
    { user: { id: "learner-b", selectedLicenseClass: "B" } },
    { user: { id: "learner-a", selectedLicenseClass: "A1" } },
  ]) {
    const initial = { accessToken: "test-token", user: { id: "learner-a", selectedLicenseClass: "B" } };
    useAuthStore.setState(initial);

    let release;
    let transportSignal;
    const query = readForLearner("learner-a", new AbortController().signal, ({ signal }) => {
      transportSignal = signal;
      return new Promise((resolve) => { release = resolve; });
    });

    useAuthStore.setState(transition);
    useAuthStore.setState(initial);
    assert.equal(transportSignal.aborted, true);
    release("stale-data");
    await assert.rejects(query, { name: "AbortError" });
  }

  t.after(() => useAuthStore.setState({ accessToken: null, user: null }));
});
