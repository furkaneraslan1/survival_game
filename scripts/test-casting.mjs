import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 0 },
  cacheDir: 'node_modules/.vite-cast-test',
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    channel: process.env.CAST_BROWSER || (process.platform === 'win32' ? 'msedge' : 'chrome'),
  });
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /THREE.PropertyBinding/.test(msg.text())) errors.push(msg.text());
  });
  page.setDefaultTimeout(10000);
  await page.goto(server.resolvedUrls.local[0] + 'casting.html');
  const ready = () => page.locator('#status').waitFor({ state: 'hidden' });
  await ready();
  assert.equal(await page.locator('#cast button').count(), 10);
  assert.equal(await page.locator('.choices button').count(), 16);
  for (let i = 0; i < 10; i++) {
    await page.locator('#cast button').nth(i).click();
    await ready();
    assert.match(await page.innerText('#metrics'), /16 motions/);
    const count = await page.evaluate(async () => {
      const buttons = document.querySelectorAll('.choices button');
      for (const b of buttons) {
        b.click();
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        if (
          document.getElementById('action').textContent !== b.textContent ||
          !Number.isFinite(parseFloat(document.getElementById('time').textContent))
        )
          throw Error(b.textContent);
      }
      return buttons.length;
    });
    console.log(await page.innerText('h1'), count);
  }
  await page.click('#save');
  await page.click('#prev');
  await ready();
  await page.click('#filter');
  await ready();
  assert.equal(await page.locator('#cast button').count(), 1);
  await page.click('#save');
  assert.equal(await page.locator('#cast button').count(), 10);
  await page.click('[data-view=rear]');
  await page.click('#pack');
  await page.click('#finish');
  await page.reload();
  await ready();
  for (const id of ['pack', 'finish'])
    assert.equal(await page.getAttribute('#' + id, 'aria-pressed'), 'false');
  assert.equal(await page.getAttribute('[data-view=rear]', 'aria-pressed'), 'true');
  await page.keyboard.down('w');
  assert.equal(await page.innerText('#action'), 'Jog');
  await page.keyboard.down('Shift');
  assert.equal(await page.innerText('#action'), 'Sprint');
  await page.keyboard.down('c');
  assert.equal(await page.innerText('#action'), 'Crouch');
  await page.keyboard.up('c');
  await page.keyboard.up('Shift');
  await page.keyboard.up('w');
  assert.equal(await page.innerText('#action'), 'Hit');
  await page.click('#play');
  await page.locator('#seek').fill('500');
  await page.click('#rate');
  assert.equal(await page.getAttribute('#play', 'aria-label'), 'Play');
  assert.equal(await page.innerText('#rate'), '0.5×');
  await page.click('#about');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('[data-view=close]');
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log('Passed 160 motion previews and studio controls');
} finally {
  await browser?.close();
  await server.close();
}
