import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../server/server.js';
import { openScores, cleanName, judge } from '../server/scores.js';
import { MISSIONS } from '../src/missions.js';

const perfect = (over = {}) => Object.fromEntries(MISSIONS.map((m) => [m.id, { ...m.solution, tries: 1, revealed: false, ...over }]));

async function withServer(fn) {
  const scores = openScores(':memory:');
  const server = createApp(scores);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (body, headers = {}) => fetch(`${url}/api/scores`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  try { await fn({ url, post, scores }); } finally { server.closeAllConnections(); await new Promise((r) => server.close(r)); scores.close(); }
}

test('points: few tries beat many, and revealing scores least', () => {
  assert.deepEqual(judge(perfect()), { points: 2800, stars: 21 });
  assert.equal(judge(perfect({ tries: 3 })).points, 2520);
  assert.equal(judge(perfect({ tries: 99 })).points, 2100);
  assert.equal(judge(perfect({ revealed: true })).points, 1050);
});

test('bots that do not win, or are not real, are refused', () => {
  const broken = [{ parts: [] }, { parts: ['goal', 'goal'] }, { parts: ['nope'] }, { parts: 'goal' }, { limit: 999 }, { limit: 2.5 }, { tries: 0 }, { tries: '1' }, { revealed: 'no' }];
  for (const b of broken) assert.throws(() => judge({ ...perfect(), refund: { ...perfect().refund, ...b } }), undefined, JSON.stringify(b));
  for (const b of [null, undefined, {}, [], { ...perfect(), train: null }]) assert.throws(() => judge(b));
});

test('nicknames are tidied and checked', () => {
  assert.equal(cleanName('  Zoë   B. '), 'Zoë B.');
  for (const bad of ['', '   ', '...', 'x'.repeat(17), '<b>hi</b>', 'f.u.c.k', 'sh1t', null, 7]) assert.throws(() => cleanName(bad), undefined, String(bad));
});

test('leaderboard ranks by points, then by who got there first', () => withServer(async ({ url, post }) => {
  await post({ runId: randomUUID(), name: 'Second', missions: perfect({ tries: 2 }) });
  await post({ runId: randomUUID(), name: 'First', missions: perfect() });
  const last = await (await post({ runId: randomUUID(), name: 'Tied', missions: perfect({ tries: 2 }) })).json();
  assert.equal(last.rank, 3);
  const text = await (await fetch(`${url}/api/scores`)).text();
  assert.deepEqual(JSON.parse(text).top.map((s) => s.name), ['First', 'Second', 'Tied']);
  assert.ok(!text.includes('run_id'), 'run ids stay private');
}));

test('one row per playthrough, which never goes down', () => withServer(async ({ post }) => {
  const runId = randomUUID();
  await post({ runId, name: 'Ada', missions: perfect() });
  const again = await (await post({ runId, name: 'Ada L', missions: perfect({ tries: 5 }) })).json();
  assert.equal(again.top.length, 1);
  assert.deepEqual([again.name, again.points], ['Ada L', 2800]);
}));

test('bad requests get clear refusals', () => withServer(async ({ post, scores }) => {
  assert.equal((await post({ runId: randomUUID(), name: 'Cheat', points: 99999 })).status, 400);
  assert.equal((await post('null')).status, 400);
  assert.equal((await post('{oops')).status, 400);
  assert.equal((await post('x'.repeat(9000))).status, 413);
  assert.equal((await post('{}', { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal(scores.top().length, 0);
}));

test('too many posts from one address are slowed down', () => withServer(async ({ post }) => {
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await post('null', { 'Fly-Client-IP': '203.0.113.9' })).status);
  assert.deepEqual(codes.slice(-2), [429, 429]);
  assert.equal((await post('null', { 'Fly-Client-IP': '203.0.113.10' })).status, 400);
}));

test('serves the game and nothing else', () => withServer(async ({ url }) => {
  for (const p of ['/', '/style.css', '/src/app.js', '/images/academy-banner.jpg', '/images/qr.svg']) assert.equal((await fetch(url + p)).status, 200, p);
  for (const p of ['/package.json', '/server/scores.js', '/data/scores.db', '/..%2fpackage.json', '/src/../package.json', '/.git/config']) assert.equal((await fetch(url + p)).status, 404, p);
}));
