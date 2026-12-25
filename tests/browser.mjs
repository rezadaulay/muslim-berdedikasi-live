import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { cleanupCloudTokens } from './cleanup-cloud.mjs';
const cloud = process.argv.includes('--cloud');
if (cloud) {
  process.loadEnvFile('.env.provision.local');
  if (!process.env.CURATOR_EMAIL || !process.env.CURATOR_PASSWORD ||
      !/^https:\/\/[a-z0-9-]+--mb9-live-testimoni-rezadaulay\.netlify\.app$/.test(process.env.TEST_BASE_URL || ''))
    throw Error('URL draft mb9 dan akun uji diperlukan');
} else {
  if (existsSync('.env.development.local')) process.loadEnvFile('.env.development.local');
  if (!process.env.LOCAL_ADMIN_PASSWORD || process.env.LOCAL_MODE !== '1') throw Error('Mode lokal diperlukan');
}
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const executablePath = process.env.CHROME_PATH || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined);
const browser = await chromium.launch({ executablePath, headless: true });
const visitor = await browser.newContext();
const curator = await browser.newContext();
const screen = await browser.newContext({ viewport: {width:1920,height:1080}, reducedMotion:'reduce' });
const v = await visitor.newPage(), c = await curator.newPage(), s = await screen.newPage();
const cloudTokens = [];
let initialSettings;
if (cloud) v.on('request', request => {
  if (new URL(request.url()).pathname === '/api/submit' && request.method() === 'POST') {
    const token = request.postDataJSON()?.token;
    if (typeof token === 'string') cloudTokens.push(token);
  }
});
const label = 'Uji ' + randomUUID().slice(0,8);
const long = ('Saya mendapat pelajaran tentang kebersamaan dan saling membantu selama acara. ').repeat(4).slice(0,295);
const results = [];
let activeCheck = 'membuka halaman';
const check = async (name, fn) => { activeCheck = name; await fn(); results.push(name); };
try {
  await check('Akses kurator tanpa sesi ditolak', async () => {
    assert.equal((await visitor.request.get(base+'/api/admin')).status(),401);
  });
  await v.goto(base+'/isi');
  await check('Validasi formulir', async () => {
    await v.getByRole('button',{name:'Kirim kesan'}).click();
    await v.getByText('Tulis kesanmu terlebih dahulu.').waitFor();
  });
  await check('Kirim kutipan panjang', async () => {
    await v.locator('#text').fill(long); await v.locator('#name').fill(label);
    await v.locator('#consent').check(); await v.getByRole('button',{name:'Kirim kesan'}).click();
    await v.getByRole('heading',{name:'Terima kasih sudah berbagi kesan.'}).waitFor();
  });
  await c.goto(base+'/atur');
  await check('Login kurator', async () => {
    await c.getByLabel('Email kurator').fill(cloud ? process.env.CURATOR_EMAIL : 'local@example.test');
    await c.getByLabel('Kata sandi').fill(cloud ? process.env.CURATOR_PASSWORD : process.env.LOCAL_ADMIN_PASSWORD);
    await c.getByRole('button',{name:'Masuk'}).click();
    await c.getByText(label,{exact:false}).first().waitFor();
    if (cloud) initialSettings = (await (await curator.request.get(base+'/api/admin')).json()).settings;
  });
  await s.goto(base+'/');
  await check('Tayangan awal cadangan', async () => { await s.getByRole('heading',{name:'Muslim Berdedikasi'}).waitFor(); });
  await check('Sunting dan setujui', async () => {
    const review = c.locator('article.review').filter({hasText:label});
    await review.getByLabel('Versi tayang').fill(long.slice(0, 280).trim() + '.');
    await review.getByRole('button',{name:'Setujui versi tayang'}).click();
    await review.getByText('Disetujui',{exact:false}).waitFor();
    assert.equal(await review.locator('.original').innerText(),long);
  });
  let changedAt;
  await check('Formulir ditutup secara terpisah', async () => {
    await c.getByRole('button',{name:'Formulir buka · Tutup'}).click();
    await c.getByRole('button',{name:'Formulir tutup · Buka'}).waitFor();
    await v.goto(base+'/isi'); await v.getByRole('heading',{name:'Formulir sudah ditutup'}).waitFor();
    await s.getByRole('heading',{name:'Muslim Berdedikasi'}).waitFor();
  });
  await check('Tayangan aktif melalui polling', async () => {
    changedAt = Date.now(); await c.getByRole('button',{name:'Tayangan nonaktif · Nyalakan'}).click();
    await s.getByRole('heading',{name:'Kesan Pengunjung'}).waitFor({timeout:30000});
    results.push('Latensi perubahan '+(Date.now()-changedAt)+' ms');
    const box = await s.locator('.stage__testimony').boundingBox();
    const stage = await s.locator('.stage').boundingBox();
    assert.ok(box && stage && box.y >= stage.y && box.y + box.height <= stage.y + stage.height*.7 + 1);
    assert.equal(Math.round(stage.width),1920); assert.equal(Math.round(stage.height),1080);
    for (const selector of ['.stage__card h1','.stage__card blockquote','.stage__card figcaption']) {
      const child = await s.locator(selector).boundingBox();
      assert.ok(child && child.y >= stage.y && child.y + child.height <= stage.y + stage.height*.7 + 1, selector);
    }
  });
  await check('Buka formulir saat tayangan tetap aktif', async () => {
    await c.getByRole('button',{name:'Formulir tutup · Buka'}).click();
    await c.getByRole('button',{name:'Formulir buka · Tutup'}).waitFor();
    await v.goto(base+'/isi'); await v.getByRole('heading',{name:'Bagikan kesanmu'}).waitFor();
    await s.getByRole('heading',{name:'Kesan Pengunjung'}).waitFor();
  });
  await check('Fallback saat koneksi gagal', async () => {
    await screen.route('**/api/stage?*', route => route.abort());
    await s.getByRole('heading',{name:'Muslim Berdedikasi'}).waitFor({timeout:30000});
    await screen.unroute('**/api/stage?*');
    await s.getByRole('heading',{name:'Kesan Pengunjung'}).waitFor({timeout:30000});
  });
  await check('Tayangan mati melalui polling', async () => {
    await c.getByRole('button',{name:'Tayangan aktif · Matikan'}).click();
    await s.getByRole('heading',{name:'Muslim Berdedikasi'}).waitFor({timeout:30000});
  });
  console.log(JSON.stringify({passed:results},null,2));
} catch (error) {
  if (!cloud) throw error;
  console.error('Uji browser cloud gagal pada tahap ' + activeCheck);
  process.exitCode = 1;
} finally {
  if (cloud) {
    if (initialSettings) await curator.request.post(base+'/api/control', {
      headers: { origin: base }, data: { form: initialSettings.form_open, stage: initialSettings.stage_on }
    }).catch(()=>{});
    await cleanupCloudTokens(cloudTokens);
  }
  await browser.close();
}
