// Production server for lastwatch.fgsk.space: serves the built game (dist/) and the save API
// (/api/world, from accounts-server.mjs). Local development does not use this file: `npm run dev`
// still runs Vite, which serves the same API. See DEPLOY.md.
//
// Runs behind a TLS proxy (Caddy). The account service reads req.socket.encrypted for its origin
// check and secure cookie, and req.socket.remoteAddress for its sign-in rate limit. Behind a proxy
// both describe the proxy, so for API requests they are set from the trusted proxy headers, and
// the connection is closed after the response so those values never reach another request.
//
// Environment: DATABASE_URL (required for accounts), PORT (default 8080), DIST (default ./dist),
// TRUST_PROXY=1 to read X-Forwarded-Proto and X-Forwarded-For.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, relative, resolve, sep } from 'node:path';
import { accountService } from './accounts-server.mjs';

const port = Number(process.env.PORT || 8080);
const root = resolve(process.env.DIST || 'dist');
const trustProxy = process.env.TRUST_PROXY === '1';
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2',
  '.hdr': 'application/octet-stream', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.wav': 'audio/wav', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};
const service = accountService();

async function file(req, res) {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!path.startsWith('/') || path.includes('//') || path.includes('\\') || path.includes('\0')) return end(res, 400);
  if (path.endsWith('/')) path += 'index.html';
  const full = normalize(join(root, path));
  if (full !== root && !full.startsWith(root + sep)) return end(res, 403);
  let info;
  try { info = await stat(full); } catch { return end(res, 404); }
  // Redirect folders to their slash form, built from the checked path so it always stays on this site.
  if (info.isDirectory()) { res.writeHead(301, { Location: '/' + relative(root, full).split(sep).join('/') + '/' }); return res.end(); }
  // Vite's hashed bundles never change; everything else is checked on each visit.
  const hashed = path.startsWith('/assets/') && /-[A-Za-z0-9_-]{8,}\.(js|css)$/.test(path);
  res.writeHead(200, { 'Content-Type': types[extname(full).toLowerCase()] || 'application/octet-stream',
    'Content-Length': info.size, 'Last-Modified': info.mtime.toUTCString(),
    'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache' });
  if (req.method === 'HEAD') return res.end();
  createReadStream(full).pipe(res);
}

function end(res, status) {
  res.writeHead(status, { 'Content-Type': 'text/plain' });
  res.end({ 400: 'Bad request', 404: 'Not found' }[status] || 'Forbidden');
}

const server = createServer((req, res) => {
  if (req.url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (req.url.startsWith('/api/world')) {
    if (trustProxy) {
      const s = req.socket;
      s.encrypted = req.headers['x-forwarded-proto'] === 'https' || undefined;
      const ip = String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim();
      if (ip) Object.defineProperty(s, 'remoteAddress', { value: ip, configurable: true });
      res.setHeader('Connection', 'close');
    }
    return service.handle(req, res);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(res, 403);
  file(req, res).catch(() => { if (!res.headersSent) end(res, 404); else res.destroy(); });
});

server.listen(port, () => console.log(`Last Watch on :${port}, files from ${root}${trustProxy ? ', behind a proxy' : ''}`));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => { service.close(); process.exit(0); }));
