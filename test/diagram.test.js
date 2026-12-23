import test from 'node:test';
import assert from 'node:assert/strict';
import { describeSlots } from '../src/diagram.js';
import { run } from '../src/engine.js';
import { MISSIONS } from '../src/missions.js';

const slotsFor = (id, harness) => {
  const m = MISSIONS.find((x) => x.id === id);
  const h = { ...m.solution, ...harness };
  return describeSlots(h, run(m, h));
};

test('a winning harness shows no trouble', () => {
  for (const m of MISSIONS) assert.ok(Object.values(slotsFor(m.id)).every((s) => s.state !== 'trouble'), m.id);
});
test('trouble is marked on the slot that caused it', () => {
  assert.equal(slotsFor('dinner', { parts: ['goal', 'stop', 'email', 'search'] }).memory.state, 'trouble');
  assert.equal(slotsFor('train', { limit: 3 }).limit.state, 'trouble');
  assert.equal(slotsFor('picnic', { parts: ['goal', 'calendar'] }).tools.state, 'trouble');
});
test('spare parts are pointed out after a win', () => {
  const { tools } = slotsFor('picnic', { parts: ['goal', 'calendar', 'weather', 'email'] });
  assert.deepEqual(tools.parts.filter((p) => p.spare).map((p) => p.id), ['email']);
});
