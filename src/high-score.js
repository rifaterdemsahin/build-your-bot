// End-of-game credits: when every mission is complete and the final
// verdict is on screen, offer to email the player their high score.
// POSTs { email, score, stars, maxScore, missions } to /api/high-score
// (see server.js for storage and optional Resend email configuration).
import { MISSIONS } from './missions.js';

const KEY = 'build-your-bot';

function completedMissions() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { saved = {}; }
  return MISSIONS.map((m) => ({ id: m.id, title: m.title, stars: saved[m.id] || 0 }));
}

function maybeShowCredits() {
  const verdict = document.getElementById('verdict');
  if (!verdict || verdict.querySelector('.high-score-form')) return;
  const missions = completedMissions();
  const finishedAll = missions.length > 0 && missions.every((m) => m.stars > 0);
  if (!finishedAll || !verdict.firstElementChild) return;
  // End of game = the verdict for the final mission: either the mission
  // nav marks the last mission current, or the verdict text celebrates
  // finishing. This avoids showing credits on earlier mission results.
  const navButtons = document.querySelectorAll('#missions button');
  const onFinalMission = navButtons.length > 0
    && navButtons[navButtons.length - 1].getAttribute('aria-current') === 'step';
  const text = verdict.textContent || '';
  const celebratory = /finished|complete|congratulations|well done|you did it/i.test(text);
  if (!onFinalMission && !celebratory) return;

  const score = missions.reduce((sum, m) => sum + m.stars, 0);
  const maxScore = missions.length * 3;
  const section = document.createElement('section');
  section.className = 'high-score-form';
  section.setAttribute('aria-label', 'Send your high score by email');
  section.style.cssText = 'margin-top:1rem;padding-top:1rem;border-top:1px solid currentColor';
  const heading = document.createElement('h3');
  heading.textContent = 'Credits — you built the bot!';
  const summary = document.createElement('p');
  summary.textContent = 'Final high score: ' + score + ' of ' + maxScore + ' stars across ' + missions.length + ' missions.';
  const form = document.createElement('form');
  const label = document.createElement('label');
  label.textContent = 'Email address ';
  const input = document.createElement('input');
  input.type = 'email';
  input.name = 'email';
  input.required = true;
  input.placeholder = 'you@example.com';
  input.autocomplete = 'email';
  label.append(input);
  const button = document.createElement('button');
  button.type = 'submit';
  button.textContent = 'Send my high score';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  form.append(label, ' ', button, status);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const response = await fetch('/api/high-score', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: input.value.trim(), score, stars: score, maxScore, missions }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) throw new Error(data.error || 'Request failed');
      status.textContent = data.emailSent
        ? 'High score sent — check your inbox.'
        : 'High score saved. Email sending is not configured on this server yet.';
    } catch (error) {
      status.textContent = 'Could not send your high score: ' + error.message;
      button.disabled = false;
    }
  });
  section.append(heading, summary, form);
  verdict.append(section);
}

const observer = new MutationObserver(maybeShowCredits);
observer.observe(document.body, { childList: true, subtree: true });
maybeShowCredits();
