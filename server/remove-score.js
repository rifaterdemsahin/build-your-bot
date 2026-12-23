// Take an entry off the leaderboard: node server/remove-score.js <id>
// Ids are in /api/scores. On Fly: fly ssh console -C "node /app/server/remove-score.js <id>"
import { join } from 'node:path';
import { openScores } from './scores.js';

const id = Number(process.argv[2]);
if (!Number.isInteger(id)) { console.error('Usage: node server/remove-score.js <id>'); process.exit(1); }
const scores = openScores(process.env.SCORES_DB ?? join(import.meta.dirname, '..', 'data', 'scores.db'));
console.log(scores.remove(id) ? `Removed score ${id}.` : `No score with id ${id}.`);
scores.close();
