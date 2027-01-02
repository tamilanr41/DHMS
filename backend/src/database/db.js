import pg from 'pg';
import { config } from '../config/env.js';

// Exact money strings & timezone-safe DATE strings (matches DHMS pattern)
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (v) => (v === null ? null : Number(v)));
pg.types.setTypeParser(pg.types.builtins.INT8, (v) => (v === null ? null : Number(v)));
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);
pg.types.setTypeParser(pg.types.builtins.TIME, (v) => v);

const databaseUrl = config.db.url;
const isRemoteUrl = Boolean(
  databaseUrl && !databaseUrl.includes('127.0.0.1') && !databaseUrl.includes('localhost')
);

export const pool = databaseUrl
  ? new pg.Pool({
      connectionString: databaseUrl,
      ssl: isRemoteUrl && !databaseUrl.includes('sslmode=disable') ? { rejectUnauthorized: false } : false,
      max: config.db.max,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 8000,
      application_name: 'dentaflow_saas',
    })
  : new pg.Pool({
      host: config.db.host,
      port: config.db.port,
      database: config.db.database,
      user: config.db.user,
      password: config.db.password,
      max: config.db.max,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 8000,
      application_name: 'dentaflow_saas',
    });

pool.on('error', (err) => {
  console.error('[db] idle client error:', err.message);
});

const RAW_DB_SCHEMA = (process.env.DB_SCHEMA || (isRemoteUrl ? 'dentaflow' : 'public')).trim();
if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(RAW_DB_SCHEMA)) {
  throw new Error(`Invalid DB_SCHEMA identifier: "${RAW_DB_SCHEMA}"`);
}
const DB_SCHEMA = RAW_DB_SCHEMA;

// Ensure dedicated schema exists & isolate tables cleanly on cloud DBs (never collides with legacy DHMS tables in public)
if (DB_SCHEMA !== 'public') {
  pool.on('connect', (client) => {
    client.query(`SET search_path TO ${DB_SCHEMA}`).catch(() => {});
  });
}

export { DB_SCHEMA };

export function query(text, params) {
  return pool.query(text, params);
}

export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (DB_SCHEMA !== 'public') {
      await client.query(`SET LOCAL search_path TO ${DB_SCHEMA}`);
    }
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback failure on broken socket
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function healthCheck() {
  const { rows } = await query('SELECT 1 AS ok');
  return rows[0]?.ok === 1;
}

export async function closePool() {
  await pool.end();
}
