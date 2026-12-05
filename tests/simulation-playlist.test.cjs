require("./simulation-test-loader.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const {
  validSimulationPlaylist, simulationPlaylistPlayback,
} = require("../src/features/learning-intelligence/simulation-playlist/simulation-playlist.ts");
const {
  createSimulationPlaylistController,
} = require("../src/features/learning-intelligence/simulation-playlist/simulation-playlist-controller.ts");
const {
  SimulationPlaylistSession,
} = require("../src/features/learning-intelligence/simulation-playlist/simulation-playlist-session.tsx");

const scope = { userId: "learner", licenseClass: "B", bankVersion: "bank" };
const items = [
  { id: "two", scenarioId: "hazard-2", title: "Giao thông tại giao lộ", attemptId: null, outcome: null },
  { id: "one", scenarioId: "hazard-1", title: "Giao thông qua nút giao", attemptId: null, outcome: null },
];
const initial = {
  ...scope, id: "simulation-1", scoringVersion: "score", title: "Luyện nhận diện nguy hiểm",
  simulationEnabled: true, simulationReady: true, status: "active",
  items, currentItemId: "two", canStart: true, canAdvance: false, canEnd: true,
};
const confirmed = {
  ...initial,
  items: [{ ...items[0], attemptId: "attempt-2", outcome: { score: 4, reaction: "IN_WINDOW", sync: "pending" } }, items[1]],
  canStart: false, canAdvance: true,
};
function controllerFor(playlist, options = {}) {
  return createSimulationPlaylistController(playlist, {
    execute: options.execute ?? (async () => playlist),
    read: options.read ?? (async () => playlist),
  });
}

test("A1 unsupported and B not ready cannot start or advance but retain saved history", async () => {
  for (const capability of [{ licenseClass: "A1", simulationEnabled: false }, { simulationReady: false }]) {
    const controller = controllerFor({ ...confirmed, ...capability, canStart: true }, {
      execute: assert.fail,
    });
    await controller.execute("start");
    await controller.execute("advance");
    const html = renderToStaticMarkup(createElement(SimulationPlaylistSession, { controller }));
    assert.match(html, /4\/5/);
    assert.doesNotMatch(html, /Bắt đầu tình huống|Tình huống tiếp theo/);
  }
});

test("double start and timeout allow reconciliation before reusing the stable operation key", async () => {
  let committed = initial;
  const commands = [];
  const harness = controllerFor(initial, {
    execute: async (command) => {
      commands.push(command);
      if (commands.length === 1) throw Error("request timeout");
      committed = { ...initial, items: [{ ...items[0], attemptId: "attempt-2" }, items[1]] };
      return committed;
    },
    read: async () => committed,
  });
  await Promise.all([harness.execute("start"), harness.execute("start")]);
  await harness.execute("start");
  assert.equal(commands.length, 1);
  assert.equal(harness.getSnapshot().phase, "unconfirmed");
  await harness.refresh();
  await harness.execute("start");
  await harness.execute("start");
  assert.equal(harness.getSnapshot().playlist.items[0].attemptId, "attempt-2");
  assert.equal(commands.length, 2);
  assert.deepEqual(commands[0], commands[1]);
});

test("source-confirmed order and outcome are required before moving to the next item", async () => {
  const controller = controllerFor(initial, { execute: assert.fail });
  await controller.execute("advance");
  assert.equal(controller.getSnapshot().playlist.currentItemId, "two");
  const reordered = controllerFor(confirmed, {
    execute: async () => ({ ...confirmed, items: [...confirmed.items].reverse(), currentItemId: "one" }),
  });
  await reordered.execute("advance");
  assert.equal(reordered.getSnapshot().phase, "unconfirmed");
  const next = controllerFor(confirmed, {
    execute: async () => ({ ...confirmed, currentItemId: "one", canStart: true, canAdvance: false }),
  });
  await next.execute("advance");
  assert.equal(next.getSnapshot().playlist.currentItemId, "one");
});

test("zero, unknown, and unscored are distinct, with no inferred reaction class", () => {
  for (const reaction of ["EARLY", "LATE", "NO_RESPONSE", "UNKNOWN"]) {
    const items = confirmed.items.map((item) => item.outcome ? { ...item, outcome: { score: 0, reaction, sync: "applied" } } : item);
    assert.ok(validSimulationPlaylist({ ...confirmed, items }));
  }
  const none = renderToStaticMarkup(createElement(SimulationPlaylistSession, { controller: controllerFor(initial) }));
  assert.match(none, /Chưa có kết quả chấm điểm/);
  assert.doesNotMatch(none, /0\/5/);
  const unknown = { ...confirmed, items: [{ ...confirmed.items[0], outcome: { score: 4, reaction: "UNKNOWN", sync: "applied" } }, items[1]] };
  const result = renderToStaticMarkup(createElement(SimulationPlaylistSession, { controller: controllerFor(unknown) }));
  assert.match(result, /Chưa xác định phản ứng/);
  assert.doesNotMatch(result, /Phản ứng trong vùng chấm điểm/);
});

test("abandon preserves prior score, leaves unplayed items unscored and blocks a new start", async () => {
  const controller = controllerFor(confirmed, {
    execute: async () => ({ ...confirmed, status: "abandoned" }),
  });
  await controller.execute("end");
  assert.equal(controller.getSnapshot().playlist.status, "abandoned");
  assert.deepEqual(controller.getSnapshot().playlist.items, confirmed.items);
  await controller.execute("start");
  assert.equal(controller.getSnapshot().playlist.status, "abandoned");
});

test("Practice playback must match the current attempt and bank, and cannot seek or skip", () => {
  const model = {
    scope,
    scenario: { id: items[0].scenarioId },
    phase: "playing", attemptId: "attempt-2", policy: { allowSeek: true },
    shortcuts: { skip: true },
  };
  const attempted = {
    ...initial, items: [{ ...items[0], attemptId: "attempt-2" }, items[1]],
    playback: { itemId: "two", model, actions: {} },
  };
  assert.equal(simulationPlaylistPlayback(attempted).model.policy.allowSeek, false);
  assert.equal(simulationPlaylistPlayback(attempted).model.shortcuts, undefined);
  for (const mismatch of [{ attemptId: "different" }, { scope: { ...scope, bankVersion: "old" } }]) {
    assert.equal(simulationPlaylistPlayback({
      ...attempted, playback: { ...attempted.playback, model: { ...model, ...mismatch } },
    }), null);
  }
});
