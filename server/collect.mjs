// Minimal server: serves the static site and records submitted answers.
// Set COLLECT_URL in js/config.js to '/collect' (same origin) to turn collection on.
// Answers are appended to logs/answers.jsonl, which tools/process-rejects.mjs reads.
//
// Usage: node server/collect.mjs [port]   (default 8080)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const port = Number(process.argv[2] || process.env.PORT || 8080);
const logDir = path.join(root, 'logs');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
// only the site itself is served, never tools/, logs/ or node_modules/
const PUBLIC = ['index.html', 'js/', 'css/', 'data/', 'assets/'];
const FIELDS = ['game', 'date', 'promptId', 'input', 'matched', 'tier', 'ms', 'at'];

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/collect' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      try {
        const e = JSON.parse(body), rec = {};
        for (const k of FIELDS) if (e[k] !== undefined) rec[k] = typeof e[k] === 'string' ? e[k].slice(0, 120) : e[k];
        if (!rec.game || !rec.promptId) throw new Error('bad record');
        fs.mkdirSync(logDir, { recursive: true });
        fs.appendFileSync(path.join(logDir, 'answers.jsonl'), JSON.stringify(rec) + '\n');
        res.writeHead(204).end();
      } catch { res.writeHead(400).end(); }
    });
    return;
  }
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
  const file = path.join(root, rel);
  if (!file.startsWith(root + path.sep) || !PUBLIC.some((p) => rel === p || rel.startsWith(p)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end('not found'); return;
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.error(`serving on http://localhost:${port}`));
