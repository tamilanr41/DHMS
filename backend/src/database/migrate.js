import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BACKEND_ROOT } from '../config/env.js';
import { query, withTransaction, closePool, DB_SCHEMA } from './db.js';

const migrationsDir = path.join(BACKEND_ROOT, 'database', 'migrations');

export async function runMigrations() {
  if (DB_SCHEMA !== 'public') {
    await query(`CREATE SCHEMA IF NOT EXISTS ${DB_SCHEMA}`);
    await query(`SET search_path TO ${DB_SCHEMA}`);
  }
  await query(`
    CREATE TABLE IF NOT EXISTS saas_schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const { rows: appliedRows } = await query('SELECT filename FROM saas_schema_migrations');
  const applied = new Set(appliedRows.map((r) => r.filename));

  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query('INSERT INTO saas_schema_migrations (filename) VALUES ($1)', [file]);
    });
    console.log(`[migrate] applied ${file}`);
    count += 1;
  }

  if (count === 0) {
    console.log('[migrate] database already up to date');
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  runMigrations()
    .then(() => closePool())
    .catch((err) => {
      console.error('[migrate] failed:', err.message);
      closePool().finally(() => process.exit(1));
    });
}
