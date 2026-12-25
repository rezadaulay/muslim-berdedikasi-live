import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined),
  headless: true,
});
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const queue = ['Pertama', 'Kedua', 'Ketiga'].map(text => ({ text, name: null }));
  let requests = 0;
  await page.clock.install();
  await page.route('**/api/stage?*', async route => {
    requests++;
    const version = new URL(route.request().url()).searchParams.get('version');
    await route.fulfill({ json: { enabled: true, version: '1', queue: version === '1' ? null : queue } });
  });
  await page.goto((process.env.TEST_BASE_URL || 'http://127.0.0.1:3000') + '/');
  await page.getByText('“Pertama”', { exact: true }).waitFor();
  assert.equal(await page.locator('.stage__testimony').evaluate(el => getComputedStyle(el).animationName), 'none');
  for (const text of ['Kedua', 'Ketiga', 'Pertama']) {
    await page.clock.runFor(12000);
    await page.getByText('“' + text + '”', { exact: true }).waitFor();
  }
  assert.ok(requests >= 10, 'Polling tetap berjalan selama putaran');
  console.log('Reduced motion, polling tanpa perubahan, dan putaran kembali ke awal lulus.');
} finally {
  await browser.close();
}
