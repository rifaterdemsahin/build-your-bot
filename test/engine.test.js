import test from 'node:test';
import assert from 'node:assert/strict';
import { run, score, budgetFor, answerFor } from '../src/engine.js';
import { MISSIONS } from '../src/missions.js';
import { PARTS } from '../src/parts.js';

const byId = (id) => MISSIONS.find((m) => m.id === id);

for (const m of MISSIONS) {
  test(`${m.id}: reference harness earns three stars`, () => {
    const r = run(m, m.solution);
    assert.deepEqual(r.flaws, []);
    assert.equal(score(m, r).stars, 3);
  });

  test(`${m.id}: starting harness fails, so there is something to learn`, () => {
    assert.equal(run(m, { parts: m.start, limit: m.limit }).success, false);
  });

  test(`${m.id}: every part in the reference harness matters`, () => {
    for (const p of m.solution.parts) {
      const r = run(m, { ...m.solution, parts: m.solution.parts.filter((x) => x !== p) });
      assert.equal(r.success, false, `should fail without ${p}`);
    }
  });

  test(`${m.id}: any spare part costs a star`, () => {
    for (const p of m.parts.filter((x) => !m.solution.parts.includes(x))) {
      const r = run(m, { ...m.solution, parts: [...m.solution.parts, p] });
      assert.ok(score(m, r).stars < 3, `${p} should not be free`);
    }
  });

  test(`${m.id}: parts are real and the solution can be built`, () => {
    for (const p of [...m.parts, ...m.start]) assert.ok(PARTS[p], p);
    for (const p of [...m.solution.parts, ...m.start]) assert.ok(m.parts.includes(p), p);
    if (m.fixedLimit) assert.equal(m.solution.limit, m.limit);
  });
}

test('too few turns cuts the bot off', () => {
  const m = byId('train');
  assert.equal(run(m, { ...m.solution, limit: 3 }).flaws[0].part, 'limit');
});

test('an exact turn limit also ends the loop, without the stop instruction', () => {
  const m = byId('train');
  assert.equal(run(m, { parts: ['goal', 'search'], limit: 6 }).success, true);
  assert.equal(run(m, { parts: ['goal', 'search'], limit: 7 }).success, false);
});

test('keeping everything works but goes over budget', () => {
  const m = byId('dinner');
  const r = run(m, { limit: 12, parts: ['goal', 'stop', 'email', 'search', 'transcript'] });
  assert.equal(r.success, true);
  assert.ok(r.tokens > budgetFor(m));
});

test('asking about everything leads to a rubber-stamped mistake', () => {
  const m = byId('inbox');
  const r = run(m, { limit: 8, parts: ['goal', 'stop', 'email', 'data', 'approveAll'] });
  assert.equal(r.flaws[0].part, 'approveAll');
});

test('the revealed answer explains every part and wins at its lowest turn limit', () => {
  for (const m of MISSIONS) {
    const answer = answerFor(m);
    assert.deepEqual(answer.parts.map((p) => p.id), m.solution.parts);
    assert.ok(answer.parts.every((p) => p.without), m.id);
    if (answer.minTurns) assert.equal(run(m, { ...m.solution, limit: answer.minTurns }).success, true, m.id);
  }
});
