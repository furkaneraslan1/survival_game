// Local design workspace only. Run with node atlas/serve.mjs.
import { createServer } from 'node:http';
import {
  closeSync, createReadStream, mkdirSync, openSync, readFileSync, realpathSync,
  renameSync, statSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePlan } from './model.mjs';

const port = Number(process.env.ATLAS_PORT ?? 5187);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid ATLAS_PORT');
const host = '127.0.0.1:' + port;
const origin = 'http://' + host;
const root = realpathSync(fileURLToPath(new URL('.', import.meta.url)));
const local = join(root, '..', 'assets', 'local');
const planFile = join(local, 'blackwood-plan.json');
const backup = join(local, 'blackwood-plan.previous.json');
const limit = 1024 * 1024;
const types = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'], ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'], ['.webp', 'image/webp'], ['.png', 'image/png'],
]);

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

function load() {
  let text;
  try {
    text = readFileSync(planFile, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return { revision: 0, plan: null };
    throw error;
  }
  // Refuse to overwrite a corrupt file, leaving both it and the backup intact.
  const { revision, plan } = JSON.parse(text);
  if (!Number.isSafeInteger(revision) || revision < 1) throw Error('Invalid saved revision');
  validatePlan(plan);
  return { revision, plan };
}

function replaceFile(path, text) {
  const temp = path + '.' + process.pid + '.tmp';
  writeFileSync(temp, text, { flush: true, mode: 0o600 });
  renameSync(temp, path);
}

function save(res, text) {
  let input;
  try {
    input = JSON.parse(text);
    if (!Number.isSafeInteger(input.revision) || input.revision < 0) throw Error('Invalid revision');
    validatePlan(input.plan);
  } catch {
    return json(res, 400, { error: 'Invalid plan or revision.' });
  }
  const revision = input.revision + 1;
  const next = JSON.stringify({ revision, plan: input.plan });
  if (Buffer.byteLength(next) > limit) return json(res, 413, { error: 'Plan exceeds 1 MiB.' });

  // Keep the entire revision check and replacement synchronous. An exclusive
  // lock also protects the plan if two local servers run on different ports.
  mkdirSync(local, { recursive: true });
  const lock = planFile + '.lock';
  try {
    closeSync(openSync(lock, 'wx'));
  } catch (error) {
    if (error.code === 'EEXIST') return json(res, 409, { error: 'Another save is in progress.' });
    throw error;
  }
  try {
    const current = load();
    if (current.revision !== input.revision) {
      return json(res, 409, { revision: current.revision, error: 'A newer plan exists. Reload before saving.' });
    }
    if (current.plan) replaceFile(backup, JSON.stringify(current));
    replaceFile(planFile, next);
  } finally {
    unlinkSync(lock);
  }
  json(res, 200, { revision });
}

async function receive(req, res) {
  if (req.headers.origin !== origin) return json(res, 403, { error: 'Local requests only.' });
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
    return json(res, 415, { error: 'Expected application/json.' });
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > limit) return json(res, 413, { error: 'Plan exceeds 1 MiB.' });
    chunks.push(chunk);
  }
  save(res, Buffer.concat(chunks).toString('utf8'));
}

function serveFile(path, res) {
  const parts = path === '/' ? ['index.html'] : path.slice(1).split('/');
  const mime = types.get(extname(parts.at(-1)));
  if (!mime || parts.some(p => !/^[\w-][\w.-]*$/.test(p) ||
      /^serve\.mjs$/i.test(p) || /(^|[.-])(tests?|specs?)([.-]|$)/i.test(p))) {
    return res.writeHead(404).end();
  }
  const file = join(root, ...parts);
  try {
    // Reject links and alternate names, including Windows short paths.
    if (realpathSync(file) !== file || !statSync(file).isFile()) return res.writeHead(404).end();
  } catch {
    return res.writeHead(404).end();
  }
  res.writeHead(200, { 'Content-Type': mime });
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  const path = req.url.split('?', 1)[0];
  const site = req.headers['sec-fetch-site'];
  // A link from the game can open the planner, but cannot fetch its data.
  const entry = req.method === 'GET' && req.headers['sec-fetch-mode'] === 'navigate' &&
    req.headers['sec-fetch-dest'] === 'document' && (path === '/' || path === '/index.html');
  if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== origin) ||
      (!entry && site && site !== 'same-origin' && site !== 'none')) {
    return res.writeHead(403).end();
  }
  if (!path.startsWith('/')) return res.writeHead(400).end();
  const methods = path === '/plan' ? ['GET', 'PUT'] : ['GET', 'HEAD'];
  if (!methods.includes(req.method)) return res.writeHead(405, { Allow: methods.join(', ') }).end();
  try {
    if (path !== '/plan') return serveFile(path, res);
    if (req.method === 'GET') return json(res, 200, load());
    await receive(req, res);
  } catch (error) {
    console.error('Atlas request failed', error);
    if (!res.headersSent) json(res, 500, { error: 'Unable to access the local plan. Check the server log.' });
  }
});
server.listen(port, '127.0.0.1', () => console.log('Blackwood planner at ' + origin + '/'));
