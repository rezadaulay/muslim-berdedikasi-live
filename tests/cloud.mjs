import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { Client } from 'pg';
import { chromium } from 'playwright-core';
process.loadEnvFile('.env.provision.local');
const base = process.env.TEST_BASE_URL || '';
if (!/^https:\/\/[a-z0-9-]+--mb9-live-testimoni-rezadaulay\.netlify\.app$/.test(base)) throw Error('URL draft mb9 diperlukan');
const tokens = [], results = {};
let cookie = '', browser, initial;
const post = (path, body, origin=base) => fetch(base+'/api/'+path, {
  method:'POST', headers:{'content-type':'application/json',origin,...(cookie?{cookie}:{})},
  body:JSON.stringify(body), signal:AbortSignal.timeout(30000)
});
const get = path => fetch(base+'/api/'+path,{headers:cookie?{cookie}:{},signal:AbortSignal.timeout(30000)});
const item = (text,name='Uji API '+randomUUID().slice(0,8)) => {
  const token=randomUUID(); tokens.push(token); return {token,text,name,consent:true};
};
const statuses = rs => rs.reduce((a,r)=>(a[r.status]=(a[r.status]||0)+1,a),{});
try {
  const login=await post('login',{email:process.env.CURATOR_EMAIL,password:process.env.CURATOR_PASSWORD});
  assert.equal(login.status,200); cookie=login.headers.get('set-cookie').split(';')[0];
  initial=(await (await get('admin')).json()).settings;
  assert.equal((await post('control',{form:true,stage:false})).status,200);
  assert.equal((await post('control',{stage:true},'https://example.test')).status,403);
  const unauth=await fetch(base+'/api/admin'); assert.equal(unauth.status,401);
  const empty=await post('submit',item('')); assert.equal(empty.status,400);
  const duplicate=item('Kiriman sintetis idempotensi');
  const dup=await Promise.all(Array.from({length:20},()=>post('submit',duplicate)));
  results.duplicate=statuses(dup); assert.ok(dup.every(r=>r.status===201));
  assert.equal((await post('submit',{...duplicate,text:'Isi berbeda'})).status,409);
  const burst=await Promise.all(Array.from({length:25},(_,i)=>post('submit',item('Kiriman sintetis paralel '+i))));
  results.parallel=statuses(burst); assert.ok(burst.every(r=>r.status===201));
  const race=await Promise.all([post('control',{form:false}),...Array.from({length:10},()=>post('submit',item('Uji tutup bersamaan')))]);
  assert.equal(race[0].status,200); results.closeRace=statuses(race.slice(1));
  assert.ok(race.slice(1).every(r=>[201,409].includes(r.status)));
  assert.equal((await post('submit',item('Setelah tutup'))).status,409);
  assert.equal((await post('control',{form:true})).status,200);
  const label='Rotasi '+randomUUID().slice(0,8), texts=['Kutipan sintetis pertama','Kutipan sintetis kedua'];
  for(const t of texts) assert.equal((await post('submit',item(t,label))).status,201);
  const admin=await (await get('admin')).json();
  for(const row of admin.items.filter(x=>x.nickname===label)) assert.equal((await post('approve',{id:row.id,text:row.original_text})).status,200);
  assert.equal((await post('control',{stage:true})).status,200);
  const changed=await (await get('stage?version=0')).json();
  assert.ok(changed.queue.every(q=>Object.keys(q).sort().join(',')==='name,text'));
  assert.deepEqual(changed.queue.filter(x=>x.name===label).map(x=>x.text),texts.slice().reverse());
  const start=performance.now(), steady=await Promise.all(Array.from({length:20},()=>get('stage?version='+changed.version)));
  const bodies=await Promise.all(steady.map(r=>r.json()));
  assert.ok(bodies.every(x=>x.queue===null && x.version===changed.version));
  results.steadyPolls={count:20,batchMs:Math.round(performance.now()-start)};
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),headless:true});
  const page=await browser.newPage({viewport:{width:1080,height:1350},reducedMotion:'reduce'});
  await page.goto(base+'/');
  await page.getByText(texts[1],{exact:false}).waitFor({timeout:30000});
  const first=Date.now();
  await page.getByText(texts[0],{exact:false}).waitFor({timeout:20000});
  results.firstRotationMs=Date.now()-first;
  const second=Date.now();
  // Other approved items may follow before the queue repeats.
  await page.getByText(texts[1],{exact:false}).waitFor({timeout:60000});
  results.repeatMs=Date.now()-second;
  results.publicKeys=['name','text'];
  results.csrfAndUnauthenticated='denied';
  console.log(JSON.stringify(results,null,2));
} finally {
  if(browser) await browser.close();
  if(cookie && initial) await post('control',{form:initial.form_open,stage:initial.stage_on}).catch(()=>{});
  if(tokens.length) {
    const url=new URL(process.env.DATABASE_URL);
    url.username='postgres.'+process.env.SUPABASE_PROJECT_REF; url.password=process.env.SUPABASE_DB_PASSWORD;
    const db=new Client({connectionString:url.toString(),ssl:{ca:readFileSync('certs/supabase-prod-ca-2021.crt','utf8'),rejectUnauthorized:true}});
    try {
      await db.connect();
      await db.query('BEGIN');
      await db.query(`WITH removed AS (DELETE FROM submissions WHERE request_token = ANY($1::uuid[]) RETURNING approved_at)
        UPDATE event_settings SET stage_version=stage_version + CASE WHEN EXISTS(SELECT 1 FROM removed WHERE approved_at IS NOT NULL) THEN 1 ELSE 0 END WHERE singleton`,[tokens]);
      await db.query('COMMIT');
    } finally { await db.query('ROLLBACK').catch(()=>{}); await db.end().catch(()=>{}); }
  }
}
