// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const schema = JSON.parse(await readFile(new URL('../schemas/room-text-turn-v1/profile.schema.json', import.meta.url)));
const ajv = new Ajv2020({ strict: true });
addFormats(ajv);
ajv.addSchema(schema);
const check = (name, data) => ajv.getSchema(schema.$id + '#/$defs/' + name)(data);
const profileVersion = 'thought-khoral.room-text-turn.v1';
const id = 'a7b349b5-28ec-4df6-a0c9-4f71832856c0';
const agentId = '74686f75-6768-746b-686f-72616c000005';
const digest = 'a'.repeat(64);
const binding = { profileVersion, taskId: id, roomId: id, agentId, contextDigest: digest };
const submit = { profileVersion, roomId: id, agentId, requestId: id, text: '@pi-agent summarize', delivery: 'room' };

test('submission requires public delivery, exact identity and known fields', () => {
  assert.equal(check('submit', submit), true);
  assert.equal(check('submit', { ...submit, delivery: 'mentioned' }), false);
  assert.equal(check('submit', { ...submit, agentId: id }), false);
  assert.equal(check('submit', { ...submit, endpoint: 'https://example.invalid/' }), false);
  assert.equal(check('submit', { ...submit, text: '' }), false);
});
test('reservation returns the stable task and invoking event', () => {
  assert.equal(check('accepted', { profileVersion, taskId: id, roomId: id, agentId, triggerEventId: id }), true);
  assert.equal(check('accepted', { ...binding, triggerEventId: id }), false);
});
test('frozen input carries bounded evidence and the triggering event without ambient metadata', () => {
  const value = { ...binding, requesterId: id, triggerEventId: id,
    expiresAt: '2026-12-01T12:00:00Z', revision: 3,
    entries: [{ eventId: id, sequence: 3, authorId: id, authorRole: 'human', text: 'test' }],
    decisions: [] };
  assert.equal(check('input', value), true);
  assert.equal(check('input', { ...value, entries: [{ ...value.entries[0], audienceIds: [id] }] }), false);
  assert.equal(check('input', { ...value, entries: [] }), false);
  assert.equal(check('input', { ...value, revision: 9007199254740992 }), false);
});
test('result admits one bounded reply or one normalized failure', () => {
  assert.equal(check('result', { ...binding, status: 'completed', text: 'one reply' }), true);
  assert.equal(check('result', { ...binding, status: 'failed', code: 'interrupted' }), true);
  assert.equal(check('result', { ...binding, status: 'failed', code: 'interrupted', text: 'partial' }), false);
  assert.equal(check('result', { ...binding, status: 'completed', text: 'a'.repeat(8001) }), false);
  assert.equal(check('result', { ...binding, status: 'completed', text: 'test', contextDigest: 'bad' }), false);
});
