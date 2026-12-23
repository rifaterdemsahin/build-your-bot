import { PARTS } from './parts.js';

// Draws the bot from its harness: every fitted part is visible on the body.
export function drawBot({ parts, limit }, mood) {
  const inSlot = (slot) => parts.filter((p) => PARTS[p].slot === slot);
  const tools = inSlot('tools');
  const orders = inSlot('instructions').length;
  const memory = inSlot('memory').length;
  const checks = inSlot('checks').length;
  const guards = inSlot('guardrails').length;
  const mouth = { happy: 'M150 121q20 18 40 0', sad: 'M150 130q20 -16 40 0' }[mood] ?? 'M154 125h32';
  const eye = (x) => (mood === 'sad' ? `<path d="M${x - 8} 88l16 14m0-14l-16 14" stroke="#ffcb3d" stroke-width="5"/>` : `<circle cx="${x}" cy="95" r="9" fill="#ffcb3d"/>`);
  const label = `Your bot, fitted with ${parts.map((p) => PARTS[p].name).join(', ') || 'nothing yet'}. Turn limit ${limit}.`;

  return `<svg viewBox="0 0 340 310" role="img" aria-label="${label}" class="${mood}" fill="none" stroke-linecap="round" stroke-linejoin="round" font-family="inherit" font-weight="800" text-anchor="middle">
  <ellipse cx="170" cy="293" rx="92" ry="9" fill="#104239"/>
  <path d="M140 250v34m-14 4h26M200 250v34m-12 4h26" stroke="#c5d5cf" stroke-width="12"/>
  <g class="rig">
    ${memory ? '<rect x="82" y="150" width="50" height="88" rx="10" fill="#ffcb3d"/><path d="M90 168h14M90 184h14M90 200h14" stroke="#8a6500" stroke-width="4"/>' : ''}
    <path d="M108 172q-38 12 -40 46" stroke="#c5d5cf" stroke-width="13"/>
    <path d="M232 172q38 12 40 46" stroke="#c5d5cf" stroke-width="13"/>
    ${tools.length ? '<path d="M260 236q-4 -18 12 -20q16 2 12 20" stroke="#ffcb3d" stroke-width="8"/>' : '<circle cx="272" cy="222" r="9" fill="#c5d5cf"/>'}
    <path d="M170 50V32" stroke="#c5d5cf" stroke-width="6"/><circle cx="170" cy="26" r="8" fill="#ffcb3d"/>
    <rect x="106" y="146" width="128" height="108" rx="20" fill="#ff6b3d"/>
    <rect x="110" y="48" width="120" height="94" rx="24" fill="#ff6b3d"/>
    <rect x="122" y="66" width="96" height="70" rx="15" fill="#14302b"/>
    <g>${eye(148)}${eye(192)}</g>
    <path d="${mouth}" stroke="#ffcb3d" stroke-width="5"/>
    ${checks ? '<circle cx="192" cy="95" r="21" stroke="#fff" stroke-width="6"/><path d="M207 110l17 18" stroke="#fff" stroke-width="7"/>' : ''}
    ${orders ? `<rect x="118" y="158" width="62" height="46" rx="5" fill="#fff"/>${Array.from({ length: Math.min(orders, 4) }, (_, i) => `<path d="M126 ${168 + i * 9}h${i % 2 ? 34 : 45}" stroke="#4c665f" stroke-width="4"/>`).join('')}` : '<rect x="118" y="158" width="62" height="46" rx="5" stroke="#8f2c0c" stroke-width="2.5" stroke-dasharray="5 6"/>'}
    <circle cx="207" cy="181" r="18" fill="#14302b"/><text x="207" y="188" fill="#fff" font-size="19">${limit}</text>
    ${tools.map((t, i) => `<g transform="translate(${170 + (i - (tools.length - 1) / 2) * 20} 230)"><rect x="-9" y="-11" width="18" height="22" rx="4" fill="#14302b"/><text y="5" fill="#fff" font-size="12">${PARTS[t].emoji}</text></g>`).join('')}
    ${guards ? '<path d="M38 194q28 -4 32 -14q6 10 32 14q0 42 -32 58q-32 -16 -32 -58z" fill="#fff"/><path d="M56 215l10 11l19 -22" stroke="#17594f" stroke-width="7"/>' : '<circle cx="68" cy="222" r="9" fill="#c5d5cf"/>'}
  </g></svg>`;
}
