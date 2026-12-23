// Build Your Bot server: static files + POST /api/high-score
//
// High-score email is optional. Without mail configuration the score is
// stored (JSON Lines) and logged, and the endpoint still returns ok.
// To send real email via Resend, set these Fly secrets / env vars:
//   RESEND_API_KEY          Resend API key (secret, never commit it)
//   HIGH_SCORE_FROM_EMAIL   verified sender, e.g. scores@example.com
// Optional:
//   HIGH_SCORE_NOTIFY_EMAIL extra recipient copied on every score
//   HIGH_SCORE_STORE_PATH   where scores are appended
//                           (default: /tmp/high-scores.jsonl; on Fly this is
//                           ephemeral unless a volume is mounted there)
//   PORT                    listen port (default: 8080, matches fly.toml)
// SMTP is not wired up; use Resend above, or swap sendEmail() for an SMTP
// client configured with SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS.
import { createServer } from 'node:http';
import { appendFile, readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT) || 8080;
const storePath = process.env.HIGH_SCORE_STORE_PATH || '/tmp/high-scores.jsonl';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function sendEmail(entry) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.HIGH_SCORE_FROM_EMAIL;
  if (!key || !from) return false;
  const to = [entry.email];
  if (process.env.HIGH_SCORE_NOTIFY_EMAIL) to.push(process.env.HIGH_SCORE_NOTIFY_EMAIL);
  const lines = entry.missions.map((m) => '- ' + m.title + ': ' + m.stars + '/3 stars');
  const text = [
    'Build Your Bot high score',
    '',
    'Total: ' + entry.score + ' of ' + entry.maxScore + ' stars',
    ...lines,
    '',
    'Play again: https://build-your-bot.fly.dev/',
  ].join('\n');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify({ from, to, subject: 'Your Build Your Bot high score: ' + entry.score + '/' + entry.maxScore + ' stars', text }),
  });
  if (!response.ok) throw new Error('Resend responded ' + response.status);
  return true;
}

async function handleHighScore(req, res) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 16384) return sendJson(res, 413, { ok: false, error: 'Request too large' });
  }
  let data;
  try { data = JSON.parse(raw || '{}'); } catch { return sendJson(res, 400, { ok: false, error: 'Invalid JSON' }); }
  const email = String(data.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { ok: false, error: 'A valid email address is required' });
  }
  const missions = Array.isArray(data.missions)
    ? data.missions.slice(0, 50).map((m) => ({
        id: String(m?.id || '').slice(0, 80),
        title: String(m?.title || m?.id || 'Mission').slice(0, 120),
        stars: Math.max(0, Math.min(3, Number(m?.stars) || 0)),
      }))
    : [];
  const score = Number.isFinite(Number(data.score))
    ? Number(data.score)
    : missions.reduce((sum, m) => sum + m.stars, 0);
  const entry = {
    email,
    score,
    stars: score,
    maxScore: missions.length ? missions.length * 3 : Number(data.maxScore) || score,
    missions,
    receivedAt: new Date().toISOString(),
  };
  let stored = false;
  try {
    await appendFile(storePath, JSON.stringify(entry) + '\n', 'utf8');
    stored = true;
  } catch (error) {
    console.error('high-score store failed:', error.message);
  }
  let emailSent = false;
  try {
    emailSent = await sendEmail(entry);
  } catch (error) {
    console.error('high-score email failed:', error.message);
  }
  console.log('high-score', JSON.stringify({ email, score, missions: missions.length, stored, emailSent }));
  return sendJson(res, 200, { ok: true, stored, emailSent });
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/high-score') {
      if (req.method === 'POST') return await handleHighScore(req, res);
      if (req.method === 'GET') return sendJson(res, 200, { ok: true, endpoint: '/api/high-score', method: 'POST' });
      return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const pathname = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const filePath = normalize(join(root, pathname));
    if (!filePath.startsWith(root) || !types[extname(filePath)]) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const body = await readFile(filePath);
    res.writeHead(200, { 'content-type': types[extname(filePath)], 'cache-control': 'no-cache' });
    return res.end(req.method === 'HEAD' ? undefined : body);
  } catch (error) {
    if (error.code === 'ENOENT') {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    console.error(error);
    return sendJson(res, 500, { ok: false, error: 'Server error' });
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log('Build Your Bot listening on http://0.0.0.0:' + port);
});
