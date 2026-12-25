import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
process.loadEnvFile('.env.provision.local');
const base=process.env.TEST_BASE_URL||'';
if(!/^https:\/\/[a-z0-9-]+--mb9-live-testimoni-rezadaulay\.netlify\.app$/.test(base)) throw Error('URL draft mb9 diperlukan');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),headless:true});
let phase='layar';
try {
 const screen=await browser.newContext({viewport:{width:1920,height:1080},reducedMotion:'no-preference'});
 const page=await screen.newPage();
 await page.goto(base+'/');
 await page.getByText('Contoh kajian C',{exact:true}).waitFor({timeout:30000});
 const stage=await page.locator('.stage').boundingBox();
 assert.equal(stage.width,1920);assert.equal(stage.height,1080);
 for(const sel of ['.stage__brand','.stage__qr','.stage__card h1','.stage__card blockquote','.stage__card figcaption']){
   const b=await page.locator(sel).boundingBox();
   assert.ok(b.y>=stage.y && b.y+b.height<=stage.y+stage.height*.7+1);
 }
 const sponsors=await page.locator('.stage__sponsors').boundingBox();
 assert.ok(sponsors.y>=stage.y+stage.height*.7-1 && sponsors.y+sponsors.height<=stage.y+stage.height+1);
 phase='kode QR';
 const qr=PNG.sync.read(await page.locator('.stage__qr-code svg').screenshot());
 const decoded=jsQR(new Uint8ClampedArray(qr.data),qr.width,qr.height);
 assert.equal(decoded?.data,base+'/isi');
 await page.waitForFunction(()=>[...document.images].every(i=>i.complete && i.naturalWidth>0));
 await page.screenshot({path:'output/videotron-contoh-kajian.png'});
 phase='rotasi';
 await page.locator('.stage__exit').waitFor({timeout:16000});
 await page.getByText('Contoh kajian B',{exact:true}).waitFor({timeout:20000});
 await page.getByText('Contoh kajian A',{exact:true}).waitFor({timeout:16000});
 await page.getByText('Contoh kajian C',{exact:true}).waitFor({timeout:16000});
 phase='cadangan';
 await screen.route('**/api/stage?*',r=>r.abort());
 await page.getByRole('heading',{name:'Muslim Berdedikasi 9'}).waitFor({timeout:15000});
 await screen.unroute('**/api/stage?*');
 await page.locator('.stage__card').waitFor({timeout:15000});
 phase='pratinjau kurator';
 const curator=await browser.newPage();await curator.goto(base+'/atur');
 await curator.getByLabel('Email kurator').fill(process.env.CURATOR_EMAIL);
 await curator.getByLabel('Kata sandi').fill(process.env.CURATOR_PASSWORD);
 await curator.getByRole('button',{name:'Masuk'}).click();
 const review=curator.locator('article.review').filter({hasText:'Contoh kajian C'});
 await review.waitFor({timeout:30000});
 await review.getByLabel('Versi tayang').fill('Kesan kajian yang panjang dan tetap harus terbaca dengan jelas. '.repeat(5).slice(0,300));
 const box=await review.locator('.stage').boundingBox(),quote=await review.locator('blockquote').boundingBox();
 assert.ok(quote.y>=box.y && quote.y+quote.height<=box.y+box.height*.7+1);
 console.log('Cover, QR terbaca, logo di bawah, animasi, putaran C–B–A–C, fallback, dan pratinjau panjang lulus.');
} catch {
 console.error('Uji cover gagal pada tahap '+phase);process.exitCode=1;
} finally {await browser.close();}
