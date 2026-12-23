import { PARTS, SLOTS } from './parts.js';

// What the diagram says about one run. Kept apart from the DOM so it can be tested.
export function describeSlots(harness, result) {
  const troubled = new Set(result.flaws.map((f) => PARTS[f.part]?.slot ?? f.part));
  return Object.fromEntries(Object.keys(SLOTS).map((slot) => {
    const parts = harness.parts.filter((p) => PARTS[p].slot === slot);
    const state = troubled.has(slot) ? 'trouble' : parts.length || slot === 'limit' ? 'fitted' : 'empty';
    return [slot, { state, parts: parts.map((id) => ({ id, spare: result.success && result.unused.includes(id) })) }];
  }));
}

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}
const arrow = (char, area = '') => {
  const node = el('span', `arrow ${area}`, char);
  node.setAttribute('aria-hidden', 'true');
  return node;
};

// Job -> instructions -> loop(model -> guardrails -> tools -> checks -> memory -> model) -> answer
export function drawDiagram(harness, result, caption = 'Your bot’s architecture') {
  const slots = describeSlots(harness, result);
  const node = (slot, role) => {
    const { state, parts } = slots[slot];
    const lines = parts.map(({ id, spare }) => el('li', '', `${PARTS[id].emoji} ${PARTS[id].name}${spare ? ' (not needed)' : ''}`));
    if (!parts.length) lines.push(el('li', '', state === 'trouble' ? 'Nothing fitted' : result.success ? 'Not needed for this job' : 'None fitted'));
    return el('div', `node ${slot} ${state}`,
      el('b', '', `${SLOTS[slot].emoji} ${SLOTS[slot].name}`), el('span', 'role', role), el('ul', '', ...lines),
      ...(state === 'trouble' ? [el('strong', '', '💥 Trouble here')] : []));
  };
  const plain = (name, title, role) => el('div', `node ${name}`, el('b', '', title), el('span', 'role', role));

  return el('figure', 'diagram',
    el('figcaption', '', `🗺️ ${caption}`),
    plain('job', '🙋 You', 'give it the job'),
    arrow('↓'),
    node('instructions', 'read by the model on every turn'),
    arrow('↓'),
    el('div', `loop ${slots.limit.state}`,
      el('p', '', `🔁 The agent loop: ${result.turns} of ${harness.limit} turns used`, ...(slots.limit.state === 'trouble' ? [el('strong', '', ' 💥 Ran out')] : [])),
      plain('model', '🤖 Model', 'decides what to do next'),
      arrow('↓', 'a1'),
      node('guardrails', 'may stop an action'),
      arrow('↓', 'a2'),
      node('tools', 'carry the action out'),
      arrow('→', 'a3'),
      node('checks', 'inspect the result'),
      arrow('↑', 'a4'),
      node('memory', 'keeps what matters'),
      arrow('←', 'a5')),
    arrow('↓'),
    plain(`answer ${result.success ? 'fitted' : 'trouble'}`, result.success ? '✅ Answer' : '❌ Answer', result.success ? 'the job is done' : 'the job went wrong'));
}
