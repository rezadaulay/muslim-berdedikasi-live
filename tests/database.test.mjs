import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('PostgreSQL intake, moderation, controls, snapshot and query plan', async () => {
  const db = new PGlite();
  try {
    await db.exec(await readFile('supabase/migrations/20261225000100_live.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261225000200_text_limits.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261225000300_queue_budget.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261225000400_server_functions.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261225000500_delete_feedback.sql', 'utf8'));
    const query = async (sql, args = []) => (await db.query(sql, args)).rows;
    const token = randomUUID();
    assert.equal((await query('SELECT submit_feedback($1,$2,$3) AS r', [token,'Kesan pertama','Nisa']))[0].r, 'saved');
    assert.equal((await query('SELECT submit_feedback($1,$2,$3) AS r', [token,'Kesan pertama','Nisa']))[0].r, 'saved');
    assert.equal((await query('SELECT submit_feedback($1,$2,$3) AS r', [token,'Berbeda','Nisa']))[0].r, 'conflict');
    const [item] = await query('SELECT id FROM submissions WHERE request_token=$1', [token]);
    await query('SELECT approve_feedback($1,$2)', [item.id,'Versi tayang']);
    const [row] = await query('SELECT original_text, stage_text FROM submissions WHERE id=$1',[item.id]);
    assert.deepEqual(row, {original_text:'Kesan pertama',stage_text:'Versi tayang'});
    await query('SELECT set_event_control(false,true)');
    assert.equal((await query('SELECT submit_feedback($1,$2,$3) AS r',[randomUUID(),'Baru',null]))[0].r,'closed');
    const [settings] = await query('SELECT form_open,stage_on,stage_version FROM event_settings');
    assert.equal(settings.form_open,false); assert.equal(settings.stage_on,true); assert.equal(Number(settings.stage_version),3);
    await query("INSERT INTO submissions(request_token,original_text,stage_text,approved_at) SELECT gen_random_uuid(),'Contoh '||n,CASE WHEN n<=1000 THEN 'Tayang '||n END,CASE WHEN n<=1000 THEN now() END FROM generate_series(1,3000) n");
    await db.exec('ANALYZE submissions');
    const plan = await query('EXPLAIN (ANALYZE, BUFFERS) SELECT stage_text,nickname FROM submissions WHERE approved_at IS NOT NULL ORDER BY submitted_at DESC,id DESC LIMIT 50');
    console.log(plan.map(x => x['QUERY PLAN']).join('\n'));
    const snapshot = await query(`EXPLAIN (ANALYZE, BUFFERS) SELECT stage_on, stage_version::text AS version,
      CASE WHEN stage_on AND stage_version::text <> $1 THEN
        (SELECT coalesce(json_agg(json_build_object('text', stage_text, 'name', nickname) ORDER BY submitted_at DESC, id DESC), '[]'::json)
         FROM submissions WHERE approved_at IS NOT NULL)
      ELSE NULL END AS queue FROM event_settings WHERE singleton`, ['0']);
    console.log('Snapshot: ' + snapshot.map(x => x['QUERY PLAN']).join('\n'));
    const [before] = await query('SELECT stage_version FROM event_settings');
    assert.equal((await query('SELECT delete_feedback($1) AS deleted', [item.id]))[0].deleted, true);
    const [after] = await query('SELECT stage_version FROM event_settings');
    assert.equal(Number(after.stage_version), Number(before.stage_version) + 1);
    assert.equal((await query('SELECT delete_feedback($1) AS deleted', [item.id]))[0].deleted, false);
    const [pending] = await query('SELECT id FROM submissions WHERE approved_at IS NULL LIMIT 1');
    assert.equal((await query('SELECT delete_feedback($1) AS deleted', [pending.id]))[0].deleted, true);
    assert.equal(Number((await query('SELECT stage_version FROM event_settings'))[0].stage_version), Number(after.stage_version));
  } finally { await db.close(); }
});
