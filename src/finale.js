import { MISSIONS } from './missions.js';
import { missionPoints, MAX_POINTS } from './scoring.js';
import { drawBot } from './bot.js';

const $ = (id) => document.getElementById(id);
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const num = (n) => n.toLocaleString('en');
const row = (tag, ...cells) => el('tr', {}, ...cells.map((c) => el(tag, {}, c)));
const table = (head, rows, foot) => el('table', {}, el('thead', {}, row('th', ...head)), el('tbody', {}, ...rows), ...(foot ? [el('tfoot', {}, foot)] : []));

// The credits screen: your score, a form to save it, and the shared leaderboard.
export function setupFinale({ savePlays, openMission }) {
  let plays;
  let mine = null; // id of the row saved in this visit

  function showBoard(top) {
    if (!top.length) return $('leaderboard').replaceChildren(el('p', {}, 'No scores yet. Yours could be the first.'));
    const medals = ['🥇', '🥈', '🥉'];
    $('leaderboard').replaceChildren(table(['Place', 'Name', 'Stars', 'Points'], top.map((s, i) => {
      const r = row('td', medals[i] ?? String(i + 1), s.name, `${s.stars} ★`, num(s.points));
      if (s.id === mine) r.className = 'me';
      return r;
    })));
  }

  async function loadBoard() {
    $('leaderboard').replaceChildren(el('p', {}, 'Loading high scores…'));
    try {
      const res = await fetch('api/scores');
      if (!res.ok) throw new Error(`status ${res.status}`);
      showBoard((await res.json()).top);
    } catch {
      const again = el('button', { type: 'button' }, 'Try again');
      again.onclick = loadBoard;
      $('leaderboard').replaceChildren(el('p', {}, 'The high scores can’t be reached right now.'), again);
    }
  }

  $('score-form').onsubmit = async (event) => {
    event.preventDefault();
    const button = $('score-form').querySelector('button');
    button.disabled = true;
    $('score-status').textContent = 'Saving…';
    plays.name = $('nickname').value.trim();
    savePlays();
    try {
      const missions = Object.fromEntries(MISSIONS.map((m) => [m.id, plays.missions[m.id].best]));
      const res = await fetch('api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ runId: plays.runId, name: plays.name, missions }) });
      const data = await res.json();
      if (!res.ok) { $('score-status').textContent = data.error; return; }
      mine = data.id;
      $('score-status').textContent = `🎉 Saved! ${data.name} is number ${num(data.rank)} with ${num(data.points)} points.`;
      showBoard(data.top);
    } catch {
      $('score-status').textContent = 'Your score wasn’t saved, because the server can’t be reached. Please try again.';
    } finally { button.disabled = false; }
  };

  return {
    show(current) {
      plays = current;
      const results = MISSIONS.map((m, i) => ({ m, i, best: plays.missions[m.id]?.best }));
      const missing = results.filter((r) => !r.best);
      const done = !missing.length;
      const tries = results.reduce((n, { best }) => n + (best?.tries ?? 0), 0);
      const total = results.reduce((n, { m, best }) => n + (best ? missionPoints(m, best).points : 0), 0);

      $('finale-title').textContent = done ? '🎬 The end' : '🏆 High scores';
      $('finale-text').textContent = done
        ? 'You built seven harnesses and learned what each part is for. Take a bow.'
        : 'Finish all seven missions to get your name on the board.';
      const last = plays.missions.bakesale?.best ?? MISSIONS.at(-1).solution;
      $('finale-bot').innerHTML = drawBot(done ? last : { parts: [], limit: 6 }, done ? 'happy' : 'idle'); // our own part names only
      const academy = el('a', { href: 'https://www.cambridgeaiacademy.co.uk/' }, 'Cambridge AI Academy');
      $('credits').replaceChildren(...(done ? [['Starring', 'Your bot, as itself'], ['Harness design', 'You'], ['Takes needed', `${num(tries)} for ${MISSIONS.length} missions`], ['Presented by', academy]]
        .flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]) : []));

      $('my-score').replaceChildren(table(['Mission', 'Tries', 'Points'], results.map(({ m, i, best }) => {
        const name = `${m.emoji} ${m.title}`;
        if (best) return row('td', name, `${best.tries}${best.revealed ? ' 💡' : ''}`, `${missionPoints(m, best).points}`);
        const open = i === 0 || results[i - 1].best;
        const play = el('button', { type: 'button' }, 'Play');
        play.setAttribute('aria-label', `Play ${m.title}`);
        play.onclick = () => openMission(i);
        return row('td', name, '–', open ? play : '–');
      }), row('td', 'Total', '', `${num(total)} of ${num(MISSIONS.length * MAX_POINTS)}`)));
      $('score-form').hidden = !done;
      $('nickname').value = plays.name;
      $('score-status').textContent = '';
      loadBoard();
    },
  };
}
