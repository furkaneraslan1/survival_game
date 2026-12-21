import { legacyFixture } from './legacy-fixture.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';

const server = await createServer({ plugins: [legacyFixture('county')],
  cacheDir: 'node_modules/.vite-county-test',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
});
const channel = process.env.CAST_BROWSER || (process.platform === 'win32' ? 'msedge' : 'chrome');
let browser;
try {
  await server.listen();
  browser = await chromium.launch(
    process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel }
  );
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGL.*ERROR|Shader Error/.test(m.text())) {
      errors.push(m.text());
      console.error(m.text().slice(0, 800));
    }
  });
  await page.route('**/county.js*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        '\nwindow.readCounty=()=>({loaded:stream.loaded, waiting:stream.waiting, memory:renderer.info.memory.geometries, draws:renderer.info.render.calls, triangles:renderer.info.render.triangles, position:p.toArray(),hour});',
    });
  });
  const wait = () =>
    page.waitForFunction(
      () => window.readCounty?.().waiting === 0 && document.querySelector('#veil').hidden,
      {},
      { timeout: 20000 }
    );
  const read = () => page.evaluate(() => window.readCounty());
  const snapshot = async (place) => {
    await wait();
    await page.waitForTimeout(360);
    const report = await read();
    console.log(place, JSON.stringify(report));
    assert.ok(report.loaded < 215 && report.loaded > 120);
    assert.ok(report.position.every(Number.isFinite));
    assert.ok(report.draws > 0);
    if (process.env.COUNTY_SHOTS) {
      await mkdir('assets/local', { recursive: true });
      await page.screenshot({ path: 'assets/local/county-' + channel + '-' + place + '.jpg', quality: 92 });
    }
  };
  await page.goto(server.resolvedUrls.local[0] + '?county');
  await snapshot('hospital');
  const before = await read();
  await page.keyboard.down('w');
  await page.waitForTimeout(700);
  await page.keyboard.up('w');
  assert.ok((await read()).position[2] < before.position[2]);
  await page.keyboard.press('m');
  assert.ok(await page.locator('.expanded').isVisible());
  await page.keyboard.press('m');
  await page.click('#tour');
  await page.keyboard.down('Shift');
  await page.waitForFunction(() => document.querySelector('#jump').value === 'first', null, {
    timeout: 35000,
  });
  await page.keyboard.up('Shift');
  await wait();
  await page.keyboard.press('1');
  await wait();
  for (const place of [
    'ward',
    'imaging',
    'first',
    'lake',
    'forest',
    'second',
    'third',
    'final',
    'pass',
    'docks',
    'farms',
    'hospital',
  ]) {
    await page.selectOption('#jump', place);
    await snapshot(place);
  }
  assert.ok((await read()).memory <= before.memory + 45);
  await page.locator('#daylight').fill('1350');
  assert.equal((await read()).hour, 22.5);
  await snapshot('night');
  await page.click('#cycle');
  await page.waitForTimeout(420);
  assert.ok((await read()).hour > 22.5);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
