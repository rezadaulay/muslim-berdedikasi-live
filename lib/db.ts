import 'server-only';
import { Pool } from 'pg';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
type Row = Record<string, any>;
type Database = { query: (sql: string, values?: any[]) => Promise<Row[]> };
const shared = globalThis as typeof globalThis & { liveDb?: Promise<Database> };
export function database(): Promise<Database> {
  if (!shared.liveDb) shared.liveDb = connect().catch(e => { shared.liveDb = undefined; throw e; });
  return shared.liveDb;
}
async function connect(): Promise<Database> {
  if (process.env.NODE_ENV === 'development' && process.env.LOCAL_MODE === '1' && !process.env.NETLIFY) {
    const { PGlite } = await import('@electric-sql/pglite');
    const local = new PGlite(path.join(process.cwd(), '.local-db'));
    await local.waitReady;
    await local.exec('CREATE TABLE IF NOT EXISTS local_migrations (name text PRIMARY KEY)');
    const found = await local.query("SELECT name FROM local_migrations WHERE name = $1", ['live']);
    if (!found.rows.length) {
      const sql = await readFile(path.join(process.cwd(), 'supabase/migrations/20261225000100_live.sql'), 'utf8');
      await local.exec(sql);
      await local.query('INSERT INTO local_migrations(name) VALUES ($1)', ['live']);
    }
    const second = await local.query("SELECT name FROM local_migrations WHERE name = $1", ['text-limits']);
    if (!second.rows.length) {
      const sql = await readFile(path.join(process.cwd(), 'supabase/migrations/20261225000200_text_limits.sql'), 'utf8');
      await local.exec(sql);
      await local.query('INSERT INTO local_migrations(name) VALUES ($1)', ['text-limits']);
    }
    const third = await local.query("SELECT name FROM local_migrations WHERE name = $1", ['queue-budget']);
    if (!third.rows.length) {
      const sql = await readFile(path.join(process.cwd(), 'supabase/migrations/20261225000300_queue_budget.sql'), 'utf8');
      await local.exec(sql);
      await local.query('INSERT INTO local_migrations(name) VALUES ($1)', ['queue-budget']);
    }
    const fourth = await local.query("SELECT name FROM local_migrations WHERE name = $1", ['server-functions']);
    if (!fourth.rows.length) {
      const sql = await readFile(path.join(process.cwd(), 'supabase/migrations/20261225000400_server_functions.sql'), 'utf8');
      await local.exec(sql);
      await local.query('INSERT INTO local_migrations(name) VALUES ($1)', ['server-functions']);
    }
    const fifth = await local.query("SELECT name FROM local_migrations WHERE name = $1", ['delete-feedback']);
    if (!fifth.rows.length) {
      const sql = await readFile(path.join(process.cwd(), 'supabase/migrations/20261225000500_delete_feedback.sql'), 'utf8');
      await local.exec(sql);
      await local.query('INSERT INTO local_migrations(name) VALUES ($1)', ['delete-feedback']);
    }
    return { query: async (sql, values = []) => (await local.query(sql, values)).rows as Row[] };
  }
  if (!process.env.DATABASE_URL) throw new Error('Database belum dikonfigurasi');
  const ca = process.env.DATABASE_CA_CERT_BASE64
    ? Buffer.from(process.env.DATABASE_CA_CERT_BASE64, 'base64').toString('utf8') : undefined;
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ...(ca ? { ssl: { ca, rejectUnauthorized: true } } : {}), max: 3, connectionTimeoutMillis: 2500, query_timeout: 3500, idleTimeoutMillis: 10000 });
  return { query: async (sql, values = []) => (await pool.query(sql, values)).rows };
}
export const localMode = () => process.env.NODE_ENV === 'development' && process.env.LOCAL_MODE === '1' && !process.env.NETLIFY;
