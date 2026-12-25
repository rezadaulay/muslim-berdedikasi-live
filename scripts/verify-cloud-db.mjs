import { Client } from 'pg';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
process.loadEnvFile('.env.provision.local');
const ref = process.env.SUPABASE_PROJECT_REF;
if (!ref || process.env.SUPABASE_URL !== 'https://' + ref + '.supabase.co') throw Error('Proyek uji belum dikonfigurasi');
const url = new URL(process.env.DATABASE_URL);
if (url.username !== 'mb9_runtime.' + ref || !url.hostname.endsWith('.pooler.supabase.com')) throw Error('Pooler tidak sesuai');
url.username = 'postgres.' + ref;
url.password = process.env.SUPABASE_DB_PASSWORD;
const client = new Client({
  connectionString: url.toString(),
  ssl: { ca: readFileSync('certs/supabase-prod-ca-2021.crt', 'utf8'), rejectUnauthorized: true },
  connectionTimeoutMillis: 7000
});
const nodes = p => [p['Node Type'] + (p['Index Name'] ? ' ' + p['Index Name'] : ''), ...(p.Plans || []).flatMap(nodes)];
const stats = a => { a.sort((x,y) => x-y); return { count:a.length, p50_ms:+a[Math.floor(a.length*.5)].toFixed(1), p95_ms:+a[Math.floor(a.length*.95)].toFixed(1) }; };
const snapshot = `SELECT stage_on, stage_version::text AS version,
  CASE WHEN stage_on AND stage_version::text <> $1 THEN
    (SELECT coalesce(json_agg(json_build_object('text', stage_text, 'name', nickname) ORDER BY submitted_at DESC, id DESC), '[]'::json)
      FROM submissions WHERE approved_at IS NOT NULL)
  ELSE NULL END AS queue FROM event_settings WHERE singleton`;
try {
  await client.connect();
  await client.query('BEGIN');
  await client.query(`INSERT INTO submissions(request_token, original_text, nickname, stage_text, approved_at, submitted_at)
    SELECT gen_random_uuid(), 'Data sintetis ' || i, 'Uji',
      CASE WHEN i % 3 = 0 THEN 'Kesan sintetis ' || i END,
      CASE WHEN i % 3 = 0 THEN now() END,
      now() - i * interval '1 second' FROM generate_series(1,3000) i`);
  await client.query('ANALYZE submissions');
  await client.query('UPDATE event_settings SET stage_on = true WHERE singleton');
  const version = (await client.query('SELECT stage_version::text AS version FROM event_settings WHERE singleton')).rows[0].version;
  const explain = async (sql, params) => (await client.query('EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ' + sql, params)).rows[0]['QUERY PLAN'][0];
  const order = await explain('SELECT stage_text, nickname FROM submissions WHERE approved_at IS NOT NULL ORDER BY submitted_at DESC, id DESC LIMIT 50');
  const change = await explain(snapshot, ['']);
  const same = await explain(snapshot, [version]);
  const measure = async (count, v) => {
    const times = [];
    for (let i=0; i<count; i++) { const start=performance.now(); await client.query(snapshot,[v]); times.push(performance.now()-start); }
    return stats(times);
  };
  console.log(JSON.stringify({
    synthetic_rows:3000, approved_synthetic:1000, transaction:'rolled back',
    order:{nodes:nodes(order.Plan),execution_ms:order['Execution Time'],shared_hits:order.Plan['Shared Hit Blocks']},
    changed:{nodes:nodes(change.Plan),execution_ms:change['Execution Time'],shared_hits:change.Plan['Shared Hit Blocks']},
    unchanged:{nodes:nodes(same.Plan),execution_ms:same['Execution Time']},
    roundtrips:{unchanged:await measure(50,version),changed:await measure(10,'')}
  },null,2));
} finally { await client.query('ROLLBACK').catch(()=>{}); await client.end().catch(()=>{}); }
