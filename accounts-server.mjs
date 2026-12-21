import { worldStore, databaseUrl } from './world-store.mjs';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);
const random = size => randomBytes(size).toString('hex');
const digest = text => createHash('sha256').update(text).digest('hex');
const lifetime = 7 * 86400;

export function accountService(url = databaseUrl, schema) {
  const db = url && worldStore(url, schema);
  let ready;
  const attempts = new Map();
  async function handle(req, res) {
    const send = (status, result) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(result));
    };
    const fail = (message, status = 400) => send(status, { error: message });
    const action = req.url.split('/').at(-1);
    const sid = digest(req.headers.cookie?.match(/(?:^|; *)lastwatch=([a-f0-9]{64})(?:;|$)/)?.[1] || '');
    const now = Math.floor(Date.now() / 1000);
    const cookie = value => res.setHeader('Set-Cookie', 'lastwatch=' + value +
      '; HttpOnly; SameSite=Strict; Path=/api/world; Max-Age=' + (value ? lifetime : 0) + (req.socket.encrypted ? '; Secure' : ''));
    try {
      if (!db) return fail('Configure PostgreSQL to enable accounts', 503);
      if (req.headers.origin && req.headers.origin !== (req.socket.encrypted ? 'https://' : 'http://') + req.headers.host)
        return fail('Invalid origin', 403);
      ready ??= db.migrate().catch(error => { ready = null; throw error; });
      await ready;
      if (req.method === 'GET' && action === 'session') return send(200, await db.load(sid, now));
      if (req.method !== 'POST' || req.headers.origin !== (req.socket.encrypted ? 'https://' : 'http://') + req.headers.host ||
          req.headers['content-type'] !== 'application/json') return fail('Invalid request', 403);
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > (action === 'save' ? 4194304 : 2048)) return fail('Request too large', 413);
        chunks.push(chunk);
      }
      const data = JSON.parse(Buffer.concat(chunks).toString());
      if (action === 'logout') {
        await db.query('DELETE FROM sessions WHERE token=$1', [sid]);
        cookie('');
        return send(200, {});
      }
      if (action === 'save') {
        if (!data.state || Array.isArray(data.state) || typeof data.state !== 'object' ||
            !Number.isSafeInteger(data.revision) || typeof data.seed !== 'string' ||
            !Object.keys(data.state).every(k => /^(version|player|vehicles|construction|story|region:-?\d+:-?\d+)$/.test(k)))
          return fail('Invalid save');
        const status = await db.save(sid, now, data);
        if (status === 401) return fail('Sign in again to save', 401);
        if (status === 409) return fail('World changed in another session. Reload before playing.', 409);
        return send(200, { revision: data.revision + 1 });
      }
      if (!['register', 'login'].includes(action)) return fail('Unknown operation', 404);
      const ip = req.socket.remoteAddress;
      let bucket = attempts.get(ip);
      if (!bucket || bucket.until < now) attempts.set(ip, bucket = { count: 0, until: now + 60 });
      if (++bucket.count > 15) return fail('Try again in one minute', 429);
      const name = typeof data.name === 'string' ? data.name.trim().toLowerCase() : '';
      if (!/^[\p{L}\p{N}_-]{3,32}$/u.test(name) || typeof data.password !== 'string' ||
          data.password.length < 8 || data.password.length > 128) return fail('Use 3–32 letters, digits, _ or - and an 8–128 character password.');
      const row = (await db.query('SELECT salt, verifier FROM accounts WHERE name=$1', [name])).rows[0];
      const salt = row?.salt ?? random(16);
      const verifier = await derive(data.password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 });
      if (action === 'register') {
        const added = await db.query('INSERT INTO accounts(name,salt,verifier,seed) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',
          [name, salt, verifier, random(16)]);
        if (!added.rowCount) return fail('Choose another username', 409);
      } else if (!row || !timingSafeEqual(row.verifier, verifier)) return fail('Incorrect username or password', 401);
      const token = random(32);
      await db.query('DELETE FROM sessions WHERE expires<=$1 OR token=$2', [now, sid]);
      await db.query('INSERT INTO sessions SELECT $1,id,$2 FROM accounts WHERE name=$3', [digest(token), now + lifetime, name]);
      cookie(token);
      send(200, {});
    } catch (error) {
      if (error instanceof SyntaxError) return fail('Invalid JSON');
      fail('World service unavailable', 500);
    }
  }
  return { handle, close: () => db?.close() };
}
