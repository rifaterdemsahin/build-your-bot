import { run, score } from './engine.js';

export const MAX_POINTS = 400; // per mission

/** Points for one mission. Shared by the page and the server, which replays the bot itself. */
export function missionPoints(mission, { parts, limit, tries, revealed }) {
  const { stars } = score(mission, run(mission, { parts, limit }));
  if (!stars) return { stars: 0, points: 0 };
  const points = revealed ? stars * 50 : stars * 100 + Math.max(0, 100 - 20 * (tries - 1));
  return { stars, points };
}
