import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

if (existsSync('.env.development.local')) process.loadEnvFile('.env.development.local');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname) || process.env.LOCAL_MODE !== '1') {
  throw Error('Uji mobile memerlukan server lokal.');
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined),
  headless: true,
});
try {
  for (const width of [320, 390, 430]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const noOverflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.goto(base + '/isi');
    await page.getByRole('heading', { name: 'Bagikan kesanmu' }).waitFor();
    await noOverflow();
    assert.ok(await page.locator('#consent').isChecked());
    await page.getByRole('button', { name: 'Kirim kesan' }).click();
    await page.getByText('Tulis kesanmu terlebih dahulu.').waitFor();
    if (width === 390) await page.screenshot({ path: 'output/formulir-mobile.png', fullPage: true });
    await page.goto(base + '/atur');
    await page.getByLabel('Email kurator').fill('local@example.test');
    await page.getByLabel('Kata sandi').fill(process.env.LOCAL_ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await page.getByRole('heading', { name: 'Kendali acara' }).waitFor();
    await noOverflow();
    assert.ok(await page.getByRole('button', { name: /Formulir (buka|tutup)/ }).isVisible());
    assert.ok(await page.getByRole('button', { name: /Tayangan (aktif|nonaktif)/ }).isVisible());
    await context.close();
  }
  for (const [oldPath, newPath] of [['/kurator','/atur'], ['/tayang','/']]) {
    const response = await fetch(base + oldPath, { redirect: 'manual' });
    assert.equal(response.status, 307);
    assert.equal(new URL(response.headers.get('location'), base).pathname, newPath);
  }
  console.log('Formulir dan login kurator lulus pada lebar 320, 390, dan 430 px. Alamat lama mengalihkan dengan benar.');
} finally { await browser.close(); }
