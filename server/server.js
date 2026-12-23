import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { BadScore, openScores } from './scores.js';

const ROOT = join(import.meta.dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const MAX_BODY = 8192;
const PER_MINUTE = 10;

// Only these files can ever be served; requests are looked up, never turned into paths.
function publicFiles() {
  const names = ['index.html', 'style.css', 'version.json', ...['src', 'images'].flatMap((d) => readdirSync(join(ROOT, d)).map((f) => `${d}/${f}`))];
  const files = new Map(names.filter((n) => TYPES[extname(n)] && existsSync(join(ROOT, n))).map((n) => ['/' + n, n]));
  return files.set('/', 'index.html');
}

export function createApp(scores) {
  const files = publicFiles();
  let hits = new Map(); // address -> posts this minute; kept in memory only
  const sweep = setInterval(() => { hits = new Map(); }, 60_000);
  sweep.unref();

  const json = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(JSON.stringify(body));
  };

  async function submit(req, res) {
    const who = req.headers['fly-client-ip'] ?? req.socket.remoteAddress;
    hits.set(who, (hits.get(who) ?? 0) + 1);
    if (hits.get(who) > PER_MINUTE) return json(res, 429, { error: 'Too many tries. Wait a minute, then send it again.' });
    if (!req.headers['content-type']?.startsWith('application/json')) return json(res, 415, { error: 'Expected JSON.' });
    let body = '';
    for await (const chunk of req.setEncoding('utf8')) {
      body += chunk;
      if (body.length > MAX_BODY) { res.setHeader('Connection', 'close'); return json(res, 413, { error: 'That score is too large.' }); }
    }
    let data;
    try { data = JSON.parse(body); } catch { return json(res, 400, { error: 'That score could not be read.' }); }
    return json(res, 200, scores.submit(data ?? {}));
  }

  function sendFile(req, res, name) {
    const body = readFileSync(join(ROOT, name));
    const etag = `"${createHash('sha1').update(body).digest('base64url')}"`;
    const headers = { 'Content-Type': TYPES[extname(name)], 'Cache-Control': 'no-cache', ETag: etag, 'X-Content-Type-Options': 'nosniff', Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === etag) return res.writeHead(304, headers).end();
    const zip = extname(name) !== '.jpg' && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    res.writeHead(200, zip ? { ...headers, 'Content-Encoding': 'gzip' } : headers);
    return res.end(req.method === 'HEAD' ? undefined : zip ? gzipSync(body) : body);
  }

  const server = createServer(async (req, res) => {
    try {
      const path = req.url.split('?')[0];
      if (path === '/api/scores') {
        if (req.method === 'GET') return json(res, 200, { top: scores.top() });
        if (req.method === 'POST') return await submit(req, res);
        return json(res, 405, { error: 'Not allowed.' });
      }
      const name = files.get(path);
      if (!name || !['GET', 'HEAD'].includes(req.method)) return res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      return sendFile(req, res, name);
    } catch (err) {
      if (err instanceof BadScore) return json(res, 400, { error: err.message });
      console.error(err);
      if (!res.headersSent) return json(res, 500, { error: 'Something went wrong. Please try again.' });
      return res.end();
    }
  });
  server.on('close', () => clearInterval(sweep));
  return server;
}

if (import.meta.main) {
  const file = process.env.SCORES_DB ?? join(ROOT, 'data', 'scores.db');
  mkdirSync(dirname(file), { recursive: true });
  const scores = openScores(file);
  const port = Number(process.env.PORT ?? 4173);
  const server = createApp(scores).listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(`Build Your Bot: http://localhost:${port}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { server.close(() => { scores.close(); process.exit(0); }); server.closeAllConnections(); });
}
