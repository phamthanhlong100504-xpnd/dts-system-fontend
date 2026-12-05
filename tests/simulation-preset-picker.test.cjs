require('./simulation-test-loader.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const {fillSimulationPreset} = require('../src/features/admin/admin05/simulation-preset-picker.ts');

const rows = Array.from({length: 60}, (_, i) => ({scenarioId: String(i + 1), chapterId: Math.floor(i / 10) + 1}));

test('fills the default quota around ordered selections without duplicates', () => {
  const selected = ['54', '2'];
  const result = fillSimulationPreset(rows, selected, [2, 1, 2, 1, 2, 2], () => 0);
  assert.deepEqual(result.slice(0, 2), selected);
  assert.equal(new Set(result).size, 10);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(chapter => rows.filter(row =>
    row.chapterId === chapter && result.includes(row.scenarioId)).length), [2, 1, 2, 1, 2, 2]);
});

test('fills a custom quota and leaves chapters with a zero quota empty', () => {
  const result = fillSimulationPreset(rows, ['26'], [0, 0, 10, 0, 0, 0], () => 0.9);
  assert.equal(result[0], '26');
  assert.equal(new Set(result).size, 10);
  assert.ok(result.every(id => Number(id) >= 21 && Number(id) <= 30));
});

test('reports the chapter and leaves the selection unchanged on failure', () => {
  const selected = ['11', '12'];
  assert.throws(() => fillSimulationPreset(rows, selected, [2, 1, 2, 1, 2, 2]), /Chương 2/);
  assert.throws(() => fillSimulationPreset(rows.slice(0, 49), selected, [8, 2, 0, 0, 0, 1]), /Chương 6/);
  assert.deepEqual(selected, ['11', '12']);
});
