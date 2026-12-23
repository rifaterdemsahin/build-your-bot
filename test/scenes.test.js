import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENES, oopsFor } from '../src/scenes.js';
import { run } from '../src/engine.js';
import { MISSIONS } from '../src/missions.js';

test('every mission has a story and a picture for every way it can fail', () => {
  for (const m of MISSIONS) {
    assert.equal(SCENES[m.id].story.length, 3, m.id);
    const harnesses = [
      { parts: [], limit: 20 }, { parts: m.parts, limit: 20 }, { parts: [], limit: 1 },
      ...m.solution.parts.map((p) => ({ ...m.solution, parts: m.solution.parts.filter((x) => x !== p) })),
    ];
    for (const h of harnesses) for (const f of run(m, h).flaws) assert.ok(oopsFor(m.id, f.part), `${m.id}: ${f.part}`);
  }
});
