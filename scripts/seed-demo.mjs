import { existsSync } from 'node:fs';
const cloud = process.argv.includes('--cloud');
if (cloud) {
  process.loadEnvFile('.env.provision.local');
  if (!/^https:\/\/[a-z0-9-]+--mb9-live-testimoni-rezadaulay\.netlify\.app$/.test(process.env.TEST_BASE_URL || ''))
    throw Error('URL draft mb9 diperlukan');
} else {
  if (existsSync('.env.development.local')) process.loadEnvFile('.env.development.local');
  if (process.env.LOCAL_MODE !== '1') throw Error('Mode lokal diperlukan');
}
const base = cloud ? process.env.TEST_BASE_URL : 'http://127.0.0.1:3000';
let cookie = '';
async function post(path, body) {
  const r = await fetch(base+'/api/'+path, {method:'POST', headers:{
    origin:base, 'content-type':'application/json', ...(cookie ? {cookie} : {})
  }, body:JSON.stringify(body), signal:AbortSignal.timeout(30000)});
  if (!r.ok) throw Error('Permintaan '+path+' gagal HTTP '+r.status);
  return r;
}
const login = await post('login', {
  email: cloud ? process.env.CURATOR_EMAIL : 'local@example.test',
  password: cloud ? process.env.CURATOR_PASSWORD : process.env.LOCAL_ADMIN_PASSWORD
});
cookie = login.headers.get('set-cookie')?.split(';')[0] || '';
if (!cookie) throw Error('Sesi kurator tidak tersedia');
const examples = [
  {token:'e90d781a-2ae6-4d10-8d0c-41bf49040a01',name:'Contoh kajian A',text:'Acara ini mengingatkan saya bahwa belajar agama perlu disertai adab dan semangat berbagi.'},
  {token:'e90d781a-2ae6-4d10-8d0c-41bf49040a02',name:'Contoh kajian B',text:'Bagian diskusi membuat saya lebih berani bertanya. Semoga ilmu hari ini bisa saya praktikkan bersama keluarga.'},
  {token:'e90d781a-2ae6-4d10-8d0c-41bf49040a03',name:'Contoh kajian C',text:'Saya senang bertemu teman-teman dari berbagai daerah. Suasananya hangat dan materi kajiannya mudah diikuti.'}
];
for (const e of examples) await post('submit',{token:e.token,text:e.text,name:e.name,consent:true});
const found = new Map();
let cursor = '';
do {
  const r = await fetch(base+'/api/admin'+(cursor?'?cursor='+encodeURIComponent(cursor):''), {headers:{cookie},signal:AbortSignal.timeout(30000)});
  if (!r.ok) throw Error('Antrean tidak tersedia HTTP '+r.status);
  const page = await r.json();
  for (const row of page.items) if (examples.some(e=>e.name===row.nickname && e.text===row.original_text)) found.set(row.nickname,row);
  cursor = page.next;
} while (cursor && found.size < examples.length);
if (found.size !== examples.length) throw Error('Contoh belum ditemukan lengkap');
for (const e of examples) {
  const row = found.get(e.name);
  if (!row.approved_at) await post('approve',{id:row.id,text:e.text});
}
if (process.argv.includes('--show')) await post('control',{stage:true});
console.log('Tiga contoh sintetis disiapkan dan disetujui.' + (process.argv.includes('--show') ? ' Tayangan aktif.' : ''));
