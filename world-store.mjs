import pg from 'pg';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const local = join(homedir(), '.last-watch', 'database-url');
export const databaseUrl = process.env.DATABASE_URL || (existsSync(local) ? readFileSync(local, 'utf8').trim() : null);

export function worldStore(url, schema = 'last_watch') {
  if (!/^[a-z_0-9]+$/.test(schema)) throw Error('Invalid schema');
  const pool = new pg.Pool({ connectionString: url, max: 8, connectionTimeoutMillis: 5000,
    options: '-c search_path=' + schema });
  pool.on('error', error => console.error('PostgreSQL pool error', error.code));
  async function transaction(run) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const value = await run(client);
      await client.query('COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }
  async function migrate() {
    await transaction(async c => {
      await c.query('SELECT pg_advisory_xact_lock(81635214)');
      await c.query(`
        CREATE SCHEMA IF NOT EXISTS ${schema};
        CREATE TABLE IF NOT EXISTS accounts (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text UNIQUE NOT NULL,
          salt text NOT NULL, verifier bytea NOT NULL, seed text UNIQUE NOT NULL,
          revision integer NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS sessions (
          token text PRIMARY KEY, owner uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
          expires bigint NOT NULL
        );
        CREATE INDEX IF NOT EXISTS sessions_expiration ON sessions(expires);
        CREATE TABLE IF NOT EXISTS sections (
          owner uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, key text NOT NULL,
          data jsonb NOT NULL, PRIMARY KEY(owner,key)
        ) PARTITION BY HASH(owner);
        ${Array.from({length: 16}, (_, n) =>
          'CREATE TABLE IF NOT EXISTS sections_' + n + ' PARTITION OF sections FOR VALUES WITH (MODULUS 16, REMAINDER ' + n + ');').join('\n')}
      `);
    });
  }
  async function load(token, now) {
    const { rows } = await pool.query(`
      SELECT a.name,a.seed,a.revision,
        (SELECT jsonb_object_agg(key,data) FROM sections WHERE owner=a.id) AS state
      FROM accounts a JOIN sessions s ON a.id=s.owner WHERE token=$1 AND expires>$2`, [token, now]);
    return rows[0] ?? null;
  }
  async function save(token, now, {seed, revision, state}) {
    return transaction(async c => {
      const session = await c.query('SELECT owner FROM sessions WHERE token=$1 AND expires>$2', [token, now]);
      if (!session.rowCount) return 401;
      const id = session.rows[0].owner;
      const change = await c.query('UPDATE accounts SET revision=revision+1 WHERE id=$1 AND seed=$2 AND revision=$3', [id, seed, revision]);
      if (!change.rowCount) return 409;
      await c.query(`INSERT INTO sections(owner,key,data)
        SELECT $1,key,value FROM jsonb_each($2::jsonb) WHERE value <> 'null'::jsonb
        ON CONFLICT(owner,key) DO UPDATE SET data=EXCLUDED.data WHERE sections.data IS DISTINCT FROM EXCLUDED.data`, [id, state]);
      const deleted = Object.keys(state).filter(k => state[k] === null);
      if (deleted.length) await c.query('DELETE FROM sections WHERE owner=$1 AND key=ANY($2)', [id, deleted]);
      return 200;
    });
  }
  return { migrate, load, save, query: pool.query.bind(pool), close: () => pool.end() };
}
