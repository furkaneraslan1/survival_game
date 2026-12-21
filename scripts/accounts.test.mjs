import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import pg from 'pg';
import { randomBytes } from 'node:crypto';
import { databaseUrl } from '../world-store.mjs';
import { accountService } from '../accounts-server.mjs';

test('account worlds survive restart and cannot overwrite one another', { skip: !databaseUrl }, async t => {
  const schema = 'test_' + randomBytes(8).toString('hex');
  let service = accountService(databaseUrl, schema);
  const server = createServer((req, res) => service.handle(req, res));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    server.close();
    await service.close();
    const client = new pg.Client({connectionString:databaseUrl});
    await client.connect();
    await client.query('DROP SCHEMA ' + schema + ' CASCADE');
    await client.end();
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  async function request(action, cookie = '', body, status = 200) {
    const res = await fetch(origin + '/' + action, {
      method: body ? 'POST' : 'GET', headers: { origin, cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, status);
    return res.headers.get('set-cookie')?.split(';')[0] ?? await res.json();
  }
  const alice = {name: 'Alice', password: 'test-only-123'};
  const a = await request('register', '', alice);
  const b = await request('register', '', {...alice, name:'Bob'});
  const world = await request('session', a);
  const other = await request('session', b);
  assert.notEqual(world.seed, other.seed);
  const save = { ...world, state: {version: 1, player: {wood: 12}} };
  await request('save', b, save, 409);
  await request('save', '', save, 401);
  await request('save', a, save);
  await request('save', a, save, 409);
  await request('save', a, {...save, revision:1, state:{'region:1:0': {trees:[[3,2]]}}});
  assert.equal((await request('session', a)).state['region:1:0'].trees[0][1], 2);
  await request('save', a, {...save, revision:2, state:{'region:1:0': null, story:{stage:2,player:{wood:8}}}});
  await request('logout', a, {});
  assert.equal(await request('session', a), null);
  await service.close();
  service = accountService(databaseUrl, schema);
  await request('login', '', {...alice, password:'wrong-password'}, 401);
  const restored = await request('session', await request('login', '', alice));
  assert.equal(restored.seed, world.seed);
  assert.deepEqual(restored.state, {...save.state,story:{stage:2,player:{wood:8}}});
  assert.equal(restored.revision, 3);
  assert.equal((await request('session', b)).state, null);
});
