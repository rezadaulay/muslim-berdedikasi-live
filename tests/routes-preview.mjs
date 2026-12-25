import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined),
  headless: true,
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(base + '/isi');
  await page.getByRole('heading', { name: 'Bagikan kesanmu' }).waitFor();
  const consent = page.locator('#consent');
  assert.ok(await consent.isChecked());
  assert.equal(await page.getByText(/hari terakhir/i).count(), 0);
  await page.locator('#text').fill('Kesan uji');
  await consent.uncheck();
  await page.getByRole('button', { name: 'Kirim kesan' }).click();
  await page.getByText('Centang persetujuan tayang untuk mengirim kesanmu.').waitFor();
  await page.goto(base + '/atur');
  await page.getByLabel('Email kurator').waitFor();
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(base + '/');
  await page.locator('.stage__qr-code svg').waitFor();
  const qr = PNG.sync.read(await page.locator('.stage__qr-code svg').screenshot());
  assert.equal(jsQR(new Uint8ClampedArray(qr.data), qr.width, qr.height)?.data, base + '/isi');
  assert.equal((await page.request.get(base + '/api/admin')).status(), 401);
  console.log('Rute utama, QR /isi, login /atur, dan persetujuan bawaan lulus.');
} finally { await browser.close(); }
