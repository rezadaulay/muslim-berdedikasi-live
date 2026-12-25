import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
if (existsSync('.env.development.local')) process.loadEnvFile('.env.development.local');
if (process.env.LOCAL_MODE !== '1' || !process.env.LOCAL_ADMIN_PASSWORD) throw Error('Mode lokal diperlukan');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
if (!['127.0.0.1','localhost'].includes(new URL(base).hostname)) throw Error('Hanya untuk server lokal');
let cookie = '';
async function post(path, body, origin = base) {
  return fetch(base+'/api/'+path, {method:'POST', headers:{'content-type':'application/json',origin,...(cookie ? {cookie} : {})}, body:JSON.stringify(body)});
}
async function get(path) { return fetch(base+'/api/'+path,{headers:cookie?{cookie}:{}}); }
const started = Date.now();
const login = await post('login',{email:'local@example.test',password:process.env.LOCAL_ADMIN_PASSWORD});
assert.equal(login.status,200); cookie = login.headers.get('set-cookie').split(';')[0];
assert.equal((await post('control',{form:true,stage:false})).status,200);
try {
  assert.equal((await post('control',{stage:true},'https://example.test')).status,403);
  assert.equal((await post('submit',{token:randomUUID(),text:'',name:'',consent:true})).status,400);
  const token = randomUUID(), item = {token,text:'Kiriman uji idempotensi',name:'Uji API',consent:true};
  const duplicates = await Promise.all(Array.from({length:20},()=>post('submit',item)));
  assert.ok(duplicates.every(r=>r.status===201));
  assert.equal((await post('submit',{...item,text:'Isi berbeda'})).status,409);
  const burst = await Promise.all(Array.from({length:50},(_,i)=>post('submit',{token:randomUUID(),text:'Kiriman uji paralel '+i,name:'Uji API',consent:true})));
  assert.ok(burst.every(r=>r.status===201));
  const race = await Promise.all([post('control',{form:false}),...Array.from({length:20},()=>post('submit',{token:randomUUID(),text:'Uji batas tutup',name:'',consent:true}))]);
  assert.equal(race[0].status,200);
  assert.ok(race.slice(1).every(r=>[201,409].includes(r.status)));
  assert.equal((await post('submit',{token:randomUUID(),text:'Setelah tutup',name:'',consent:true})).status,409);
  const off = await (await get('stage')).json();
  assert.equal(off.enabled,false); assert.equal(off.queue,null);
  assert.equal((await post('control',{stage:true})).status,200);
  const changed = await (await get('stage?version=0')).json();
  assert.ok(Array.isArray(changed.queue));
  assert.ok(changed.queue.every(x=>Object.keys(x).sort().join(',')==='name,text'));
  const steadyStart = Date.now();
  const steady = await Promise.all(Array.from({length:50},()=>get('stage?version='+changed.version)));
  const steadyBodies = await Promise.all(steady.map(r=>r.json()));
  assert.ok(steadyBodies.every(x=>x.queue===null && x.version===changed.version));
  console.log(JSON.stringify({duplicateRequests:20,parallelSubmissions:50,closeRace:race.slice(1).map(r=>r.status).reduce((a,s)=>(a[s]=(a[s]||0)+1,a),{}),steadyPolls:50,steadyBatchMs:Date.now()-steadyStart,totalMs:Date.now()-started}));
} finally { await post('control',{form:true,stage:false}); }
