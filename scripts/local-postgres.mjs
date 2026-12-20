// Private, loopback-only development cluster. Never change a system cluster.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, existsSync, writeFileSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import pg from 'pg';

if (process.env.DATABASE_URL) throw Error('DATABASE_URL is already configured. Start the game directly.');
const home = join(homedir(), '.last-watch');
const data = join(home, 'pgdata');
const config = join(home, 'development.json');
const port = 55473;
mkdirSync(home, { recursive: true, mode: 0o700 });
const run = (tool, args) => execFileSync(tool, args, { windowsHide: true, stdio: 'inherit' });
const secret = () => randomBytes(32).toString('hex');
if (!existsSync(config)) {
  if (existsSync(data)) throw Error('Local database configuration missing.');
  writeFileSync(config, JSON.stringify({admin: secret(), password: secret()}), { mode: 0o600, flag: 'wx' });
}
const { admin, password } = JSON.parse(readFileSync(config));
if (!existsSync(join(data, 'PG_VERSION'))) {
  const temp = join(home, 'bootstrap-' + secret());
  writeFileSync(temp, admin, { mode: 0o600, flag: 'wx' });
  try {
    run('initdb', ['-D', data, '-U', 'lw_admin', '-E', 'UTF8', '--locale=C', '--auth=scram-sha-256', '--pwfile=' + temp]);
  } finally { unlinkSync(temp); }
}
if (!existsSync(join(data, 'postmaster.pid'))) {
  run('pg_ctl', ['-D', data, '-l', join(home, 'postgres.log'), '-o', '-p ' + port + ' -h 127.0.0.1', '-w', 'start']);
}
const conn = { host: '127.0.0.1', port, user: 'lw_admin', password: admin, database: 'postgres' };
const client = new pg.Client(conn);
await client.connect();
try {
  if (!(await client.query("SELECT 1 FROM pg_roles WHERE rolname='lw_game'")).rowCount) {
    if (!/^[a-f0-9]{64}$/.test(password)) throw Error('Invalid local configuration');
    await client.query("CREATE ROLE lw_game LOGIN PASSWORD '" + password + "'");
  }
  if (!(await client.query("SELECT 1 FROM pg_database WHERE datname='last_watch'")).rowCount) {
    await client.query('CREATE DATABASE last_watch OWNER lw_game');
  }
  writeFileSync(join(home, 'database-url'), 'postgresql://lw_game:' + password + '@127.0.0.1:' + port + '/last_watch', {mode: 0o600});
  console.log('Local PostgreSQL ready on port ' + port);
} finally { await client.end(); }
