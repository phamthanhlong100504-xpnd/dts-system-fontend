require('./simulation-test-loader.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const {canReplaceAffectedPreset, parsePresetBatch} = require('../src/features/admin/admin04/write-contract.ts');

const id = '11111111-1111-4111-8111-111111111111';
const presetId = '22222222-2222-4222-8222-222222222222';
const newVersionId = '33333333-3333-4333-8333-333333333333';
const preset = {presetId, code: '08', title: 'Đề 08'};

test('bulk action is offered only for published presets with a suggestion for every affected question', () => {
  const suggested = {resolutionType: 'REPLACED', suggestedQuestionId: 120};
  const affected = {status: 'PUBLISHED', missingCount: 1, missingQuestions: [suggested]};
  assert.equal(canReplaceAffectedPreset(affected), true);
  assert.equal(canReplaceAffectedPreset({...affected, status: 'DRAFT'}), false);
  assert.equal(canReplaceAffectedPreset({...affected, missingCount: 2}), false);
  assert.equal(canReplaceAffectedPreset({...affected, missingQuestions: []}), false);
  assert.equal(canReplaceAffectedPreset({...affected, missingQuestions: [{resolutionType: 'DELETED', suggestedQuestionId: null}]}), false);
});

test('a newly loaded page can decode the latest run or an empty queue after restart', () => {
  const idle = {id: null, running: false, items: []};
  const running = {id, running: true, items: [{...preset, outcome: 'PENDING', newVersionId: null, message: null}]};
  const finished = {id, running: false, items: [{...preset, outcome: 'UPDATED', newVersionId, message: null}]};
  for (const state of [idle, running, finished]) {
    assert.deepEqual(parsePresetBatch(JSON.parse(JSON.stringify(state))), state);
  }
  assert.throws(() => parsePresetBatch({...running, running: false}), /Tiến độ/);
  assert.throws(() => parsePresetBatch({...finished, items: [{...finished.items[0], newVersionId: null}]}), /phiên bản/);
});
