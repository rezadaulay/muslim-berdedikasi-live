import { Client } from 'pg';
import { readFileSync } from 'node:fs';
export async function cleanupCloudTokens(tokens) {
  if (!tokens.length) return;
  const ref=process.env.SUPABASE_PROJECT_REF;
  const url=new URL(process.env.DATABASE_URL);
  if (!ref || process.env.SUPABASE_URL !== 'https://' + ref + '.supabase.co'
      || url.username !== 'mb9_runtime.' + ref || !url.hostname.endsWith('.pooler.supabase.com'))
    throw Error('Identitas database uji tidak sesuai');
  url.username='postgres.'+ref; url.password=process.env.SUPABASE_DB_PASSWORD;
  const db=new Client({connectionString:url.toString(),ssl:{ca:readFileSync('certs/supabase-prod-ca-2021.crt','utf8'),rejectUnauthorized:true}});
  try {
    await db.connect(); await db.query('BEGIN');
    await db.query(`WITH removed AS (DELETE FROM submissions WHERE request_token = ANY($1::uuid[]) RETURNING approved_at)
      UPDATE event_settings SET stage_version=stage_version + CASE WHEN EXISTS(SELECT 1 FROM removed WHERE approved_at IS NOT NULL) THEN 1 ELSE 0 END WHERE singleton`,[tokens]);
    await db.query('COMMIT');
  } finally { await db.query('ROLLBACK').catch(()=>{}); await db.end().catch(()=>{}); }
}
