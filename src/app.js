import { MISSIONS } from './missions.js';
import { PARTS, SLOTS } from './parts.js';
import { run, score, budgetFor, answerFor, limitFeedback } from './engine.js';
import { drawBot } from './bot.js';
import { drawDiagram } from './diagram.js';
import { missionPoints } from './scoring.js';
import { setupFinale } from './finale.js';
import { SCENES, oopsFor } from './scenes.js';
import { showVersion } from './version.js';

const $ = (id) => document.getElementById(id);
const KEY = 'build-your-bot';
const PLAYS_KEY = 'build-your-bot-plays';
const WHO = { think: ['💭', 'Thinks'], act: ['🔧', 'Acts'], see: ['👀', 'Sees'], memory: ['🧠', 'Memory'], check: ['🔍', 'Check'], guard: ['🛡️', 'Guardrail'], bad: ['💥', 'Trouble'], answer: ['💬', 'Answers'], 'answer-bad': ['💬', 'Answers'] };

let stars = load();
let plays = loadPlays(); // { runId, name, missions: { id: { tries, revealed, best } } }
let index = Math.max(0, MISSIONS.findIndex((m) => !stars[m.id]));
if (Object.keys(stars).length === MISSIONS.length) index = 0;
let harness;
let playback = null; // { timer, finish }

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    return Object.fromEntries(MISSIONS.filter((m) => [1, 2, 3].includes(saved[m.id])).map((m) => [m.id, saved[m.id]]));
  } catch { return {}; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(stars)); } catch { /* the game still works, it just won't remember */ }
}
function loadPlays() {
  const fresh = { runId: crypto.randomUUID(), name: '', missions: {} };
  try { return { ...fresh, ...JSON.parse(localStorage.getItem(PLAYS_KEY)) }; } catch { return fresh; }
}
function savePlays() {
  try { localStorage.setItem(PLAYS_KEY, JSON.stringify(plays)); } catch { /* scores just won't outlast this visit */ }
}
const playOf = (m) => (plays.missions[m.id] ??= { tries: 0, revealed: false, best: null });
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
// Decorative: the words beside it carry the meaning, so screen readers skip it.
function emoji(char) {
  const node = el('span', { className: 'emoji' }, char);
  node.setAttribute('aria-hidden', 'true');
  return node;
}
const picture = (tag, className, pic, ...text) => {
  const art = emoji(pic);
  art.className = 'pic';
  return el(tag, { className }, art, ...text);
};
const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const unlocked = (i) => i === 0 || Boolean(stars[MISSIONS[i - 1].id]);

function renderNav() {
  const onFinale = !$('finale').hidden;
  const trophy = el('button', { type: 'button', title: 'High scores' }, '🏆', el('small', {}, 'Scores'));
  trophy.setAttribute('aria-label', 'High scores');
  if (onFinale) trophy.setAttribute('aria-current', 'step');
  trophy.onclick = openFinale;
  $('missions').replaceChildren(...MISSIONS.map((m, i) => {
    const got = stars[m.id];
    const open = unlocked(i);
    const b = el('button', { type: 'button', disabled: !open, title: open ? m.title : 'Finish the mission before this one first' }, String(i + 1), el('small', {}, got ? starText(got) : ''));
    b.setAttribute('aria-label', `Mission ${i + 1}: ${m.title}. ${got ? `${got} of 3 stars` : open ? 'Not finished' : 'Locked'}`);
    if (i === index && !onFinale) b.setAttribute('aria-current', 'step');
    b.onclick = () => openMission(i, true);
    return el('li', {}, b);
  }), el('li', {}, trophy));
}

function openFinale() {
  stopPlayback();
  $('game').hidden = true;
  $('finale').hidden = false;
  renderNav();
  finale.show(plays);
  $('finale-title').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function openMission(i, focus = false) {
  stopPlayback();
  $('game').hidden = false;
  $('finale').hidden = true;
  index = i;
  const m = MISSIONS[i];
  harness = { parts: [...m.start], limit: m.limit };
  $('title').replaceChildren(emoji(m.emoji), ' ', m.title);
  $('intro').textContent = m.intro;
  $('task').textContent = m.task;
  $('materials').textContent = m.materials ?? '';
  $('story').replaceChildren(...SCENES[m.id].story.map(([pic, text]) => picture('li', 'panel', pic, el('span', {}, text))));
  renderNav();
  renderBench(m);
  toggleAnswer(false);
  clearLog();
  refresh();
  if (focus) { $('title').focus({ preventScroll: true }); window.scrollTo(0, 0); }
}

function renderBench(m) {
  const groups = Object.entries(SLOTS).map(([slot, info]) => {
    const parts = m.parts.filter((p) => PARTS[p].slot === slot);
    if (slot === 'limit' ? m.fixedLimit : !parts.length) return null;
    const legend = el('legend', {}, ...(m.slot === slot ? [el('span', { className: 'new' }, 'New')] : []), emoji(info.emoji), ' ', el('b', {}, info.name), ' ', el('span', {}, info.blurb));
    if (slot === 'limit') {
      const out = el('output', {}, `${harness.limit} turns`);
      const range = el('input', { type: 'range', min: 1, max: 20, value: harness.limit });
      range.setAttribute('aria-label', 'Turn limit');
      range.oninput = () => { harness.limit = Number(range.value); out.textContent = `${harness.limit} ${harness.limit === 1 ? 'turn' : 'turns'}`; changed(); };
      return el('fieldset', {}, legend, el('div', { className: 'limit' }, range, out));
    }
    return el('fieldset', {}, legend, el('div', { className: 'parts' }, ...parts.map((id) => {
      const box = el('input', { type: 'checkbox', checked: harness.parts.includes(id) });
      box.onchange = () => {
        harness.parts = m.parts.filter((p) => (p === id ? box.checked : harness.parts.includes(p)));
        changed();
      };
      return el('label', { className: 'part' }, box, el('b', {}, PARTS[id].name), emoji(PARTS[id].emoji), el('small', {}, PARTS[id].blurb));
    })));
  });
  $('slots').replaceChildren(...groups.filter(Boolean));
}

// Any change to the harness makes the last run out of date.
function changed() {
  stopPlayback();
  clearLog();
  refresh();
}
function clearLog() {
  $('trace').replaceChildren();
  $('verdict').replaceChildren();
  $('empty').hidden = false;
}
function refresh(mood = 'idle') {
  $('bot').innerHTML = drawBot(harness, mood); // built only from our own part names
  const cost = 100 + harness.parts.reduce((sum, p) => sum + PARTS[p].cost, 0);
  $('estimate').textContent = `About ${cost} tokens a turn. Budget: ${budgetFor(MISSIONS[index]).toLocaleString('en')}.`;
  $('code').textContent = asCode();
}

function toggleAnswer(show) {
  $('reveal').textContent = show ? '🙈 Hide answer' : '💡 Reveal answer (fewer points)';
  $('reveal').setAttribute('aria-expanded', String(show));
  $('answer').hidden = !show;
  if (!show) return $('answer').replaceChildren();

  const m = MISSIONS[index];
  playOf(m).revealed = true;
  savePlays();
  const { parts, result, minTurns } = answerFor(m);
  const fit = el('button', { type: 'button', className: 'primary' }, emoji('🔧'), ' Fit these parts');
  fit.onclick = () => {
    harness = { parts: [...m.solution.parts], limit: m.solution.limit };
    renderBench(m);
    changed();
    $('run').scrollIntoView({ block: 'center' });
    $('run').focus({ preventScroll: true });
  };
  $('answer').replaceChildren(
    el('h3', {}, 'The answer'),
    el('ul', {}, ...parts.map(({ id, without }) => el('li', {}, emoji(PARTS[id].emoji), ' ', el('b', {}, PARTS[id].name), el('span', {}, `Without it: ${without}`))),
      ...(minTurns ? [el('li', {}, emoji('🔋'), ' ', el('b', {}, `Turn limit: ${minTurns} or more`), el('span', {}, 'Any fewer and it’s cut off before it finishes.'))] : [])),
    fit,
    drawDiagram(m.solution, result, 'The answer’s architecture'));
}

function asCode() {
  const list = (slot) => harness.parts.filter((p) => PARTS[p].slot === slot).map((p) => PARTS[p].code);
  const block = (items) => (items.length ? `[\n${items.map((x) => `    ${JSON.stringify(x)},`).join('\n')}\n  ]` : '[]');
  return `bot = {
  instructions: ${block(list('instructions'))},
  tools: ${block(list('tools'))},
  memory: ${JSON.stringify(list('memory'))},
  checks: ${JSON.stringify(list('checks'))},
  guardrails: {${list('guardrails').map((g) => `\n    ${g},`).join('')}${list('guardrails').length ? '\n  ' : ''}},
  max_turns: ${harness.limit},
}

# the loop every agent runs
while turns < bot.max_turns:
  reply = model(bot.instructions, bot.tools, history)
  if reply.is_finished: break
  result = use_tool(reply)   # guardrails and checks go here
  history.add(result)        # memory goes here`;
}

function stopPlayback() {
  if (playback) clearTimeout(playback.timer);
  playback = null;
  $('run').disabled = false;
  $('skip').hidden = true;
}

function start() {
  const m = MISSIONS[index];
  const result = run(m, harness);
  playOf(m).tries += 1;
  savePlays();
  stopPlayback();
  clearLog();
  $('empty').hidden = true;
  $('run').disabled = true;
  $('skip').hidden = false;
  refresh('working');
  if (matchMedia('(max-width: 860px)').matches) $('log-title').scrollIntoView();

  let i = 0;
  let lastTurn = 0;
  const addLine = () => {
    const { kind, text, turn } = result.trace[i++];
    $('trace').append(el('li', { className: `${kind}${turn !== lastTurn ? ' turn' : ''}` }, el('span', { className: 'who' }, emoji(WHO[kind][0]), ' ', WHO[kind][1]), el('span', { className: 'what' }, text)));
    lastTurn = turn;
  };
  const finish = () => {
    while (i < result.trace.length) addLine();
    stopPlayback();
    showVerdict(m, result);
  };
  const tick = () => {
    if (i >= result.trace.length) return finish();
    addLine();
    playback.timer = setTimeout(tick, 750);
  };
  playback = { timer: 0, finish };
  tick();
}

const turnsText = (n) => `${n} ${n === 1 ? 'turn' : 'turns'}`;
function turnNote(m, result) {
  const f = limitFeedback(m, harness, result);
  if (!f) return [];
  const num = (n) => n.toLocaleString('en');
  const times = f.worstCase / budgetFor(m);
  const [title, text, bar] = {
    low: () => ['🪫 Not enough turns', `This bot needs ${turnsText(f.needed)} and you gave it ${f.limit}. It ran out before it could finish.`, '🟩'.repeat(f.limit) + '🟥'.repeat(-f.spare)],
    ok: () => ['👍 About the right number of turns', `It needed ${f.needed} and you allowed ${f.limit}. ${f.spare ? 'A few spare is a sensible cushion.' : 'That’s exact, so one surprise would cut it off.'}`, '🟩'.repeat(f.needed) + '⬜'.repeat(f.spare)],
    high: () => ['💸 Too many turns, and that gets expensive', f.wasted
      ? `The job needed ${turnsText(f.needed)}. The bot kept going for ${f.wasted} more and burned ${num(f.wastedTokens)} extra tokens.`
      : `It needed ${f.needed} and you allowed ${f.limit}. It stopped in time, so you didn’t pay for the rest. But a stuck bot could use every turn: about ${num(f.worstCase)} tokens${times > 1 ? `, or ${times.toFixed(1)} times your budget` : ''}.`,
      '🟩'.repeat(f.needed) + '🟧'.repeat(f.spare)],
  }[f.level]();
  return [el('div', { className: `turns ${f.level}` }, el('b', {}, title), picture('div', 'bar', bar), el('span', {}, text))];
}

function showVerdict(m, result) {
  refresh(result.success ? 'happy' : 'sad');
  let card;
  if (!result.success) {
    const [first, ...others] = result.flaws;
    const again = el('button', { type: 'button' }, 'Back to the bench');
    again.onclick = () => { $('slots').scrollIntoView({ block: 'start' }); $('slots').querySelector('input').focus({ preventScroll: true }); };
    const reveal = el('button', { type: 'button' }, emoji('💡'), ' Reveal answer (fewer points)');
    reveal.onclick = () => { toggleAnswer(true); $('answer').scrollIntoView({ block: 'start' }); $('answer').focus({ preventScroll: true }); };
    card = el('div', { className: 'fail' },
      el('h3', {}, emoji('💥'), ' The job went wrong'),
      el('div', { className: 'compare' },
        picture('div', 'panel wanted', SCENES[m.id].story[2][0], el('b', {}, 'You wanted'), el('span', {}, SCENES[m.id].story[2][1])),
        picture('div', 'panel got', oopsFor(m.id, first.part), el('b', {}, 'You got'), el('span', {}, first.text))),
      el('p', {}, first.why),
      ...(others.length ? [el('p', {}, `${others.length} more ${others.length === 1 ? 'problem is' : 'problems are'} marked “Trouble” above. Fix this one first, or tackle them all.`)] : []),
      ...turnNote(m, result),
      drawDiagram(harness, result),
      el('div', { className: 'actions' }, again, reveal));
  } else {
    const { goals, stars: got } = score(m, result);
    stars[m.id] = Math.max(got, stars[m.id] ?? 0);
    save();
    const play = playOf(m);
    const attempt = { parts: harness.parts, limit: harness.limit, tries: play.tries, revealed: play.revealed };
    const { points } = missionPoints(m, attempt);
    if (!play.best || points > missionPoints(m, play.best).points) play.best = attempt;
    savePlays();
    const best = missionPoints(m, play.best).points;
    renderNav();
    const detail = {
      'Task done': `in ${result.turns} turns`,
      'No spare parts': result.unused.length ? `never needed: ${result.unused.map((p) => PARTS[p].name).join(', ')}` : 'everything you fitted got used',
      'Within budget': `${result.tokens.toLocaleString('en')} of ${budgetFor(m).toLocaleString('en')} tokens`,
    };
    const last = index === MISSIONS.length - 1;
    const next = el('button', { type: 'button', className: 'primary' }, last ? '🎬 Credits and high scores' : `Next: ${MISSIONS[index + 1].title}`);
    next.onclick = () => (last ? openFinale() : openMission(index + 1, true));
    card = el('div', { className: 'win' },
      el('h3', {}, emoji(last ? '🏆' : '🎉'), last ? ' You built a complete harness' : ' Job done'),
      el('ul', {}, ...goals.map((g) => el('li', {}, `${g.met ? '★' : '☆'} `, el('b', {}, g.name), `: ${detail[g.name]}`))),
      el('p', {}, emoji('🏅'), ' ', el('b', {}, `${points} points`), best > points ? `. Your best here is still ${best}.` : ` on try ${play.tries}${play.revealed ? ', after seeing the answer' : ''}.`),
      ...turnNote(m, result),
      drawDiagram(harness, result),
      el('p', {}, emoji('💡'), ' ', m.learned),
      el('p', {}, emoji('🌍'), ' ', el('b', {}, 'In real life: '), m.real),
      ...(got < 3 ? [el('p', {}, 'Change the parts and run it again to earn the missing stars.')] : []),
      next);
  }
  $('verdict').replaceChildren(card);
  $('verdict').focus({ preventScroll: true });
  card.scrollIntoView({ block: 'nearest' });
}

$('run').onclick = start;
$('reveal').onclick = () => toggleAnswer($('answer').hidden);
$('skip').onclick = () => playback?.finish();
$('reset').onclick = () => {
  if (!confirm('Erase your stars and points, and start from the first mission?')) return;
  stars = {};
  save();
  plays = { runId: crypto.randomUUID(), name: plays.name, missions: {} };
  savePlays();
  openMission(0, true);
};
const finale = setupFinale({ savePlays, openMission: (i) => openMission(i, true) });
openMission(index);
showVersion($('version'));

// The big QR code has its own address (#qr), so a presenter can open it directly.
const syncQr = () => {
  const wanted = location.hash === '#qr';
  if (wanted && !$('qr').open) $('qr').showModal();
  if (!wanted && $('qr').open) $('qr').close();
};
$('qr').onclose = () => { if (location.hash === '#qr') history.replaceState(null, '', location.pathname); };
addEventListener('hashchange', syncQr);
syncQr();
