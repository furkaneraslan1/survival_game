import { legacyFixture } from './legacy-fixture.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const server = await createServer({ plugins: [legacyFixture()], cacheDir: 'node_modules/.vite-light-test',
  server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : 'chrome' });
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Shader Error|WebGL.*ERROR/.test(m.text())) errors.push(m.text()); });
  await page.route('**/main.js*', async route => {
    const response = await route.fetch();
    const body = await response.text() + `
      window.checkLight = {
        ready: () => playing,
        state: () => snapshot().player.lighting,
        brightness() {
          lighting.draw(player.position);
          renderer.render(scene, camera);
          const gl = renderer.getContext();
          const data = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
          gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i+1] + data[i+2];
          return sum / data.length;
        },
        cycle() {
          lighting.restore({ hour: 22, enabled: false });
          const dark = this.brightness();
          lighting.toggle();
          const lit = this.brightness();
          lighting.toggle();
          lighting.advance(14 * 75);
          const noon = this.brightness();
          return { dark, lit, noon, hour: lighting.save().hour };
        }
      };`;
    await route.fulfill({ response, body });
  });
  await page.goto(server.resolvedUrls.local[0] + '?night&creek&seed=827');
  await page.click('#choose');
  await page.click('#spawn');
  await page.waitForFunction(() => window.checkLight?.ready());
  await page.keyboard.press('l');
  await page.waitForFunction(() => checkLight.state().enabled && checkLight.state().hour > 22);
  await page.keyboard.press('i');
  await page.waitForFunction(() => !checkLight.ready());
  const paused = await page.evaluate(() => checkLight.state());
  await page.waitForTimeout(450);
  assert.deepEqual(await page.evaluate(() => checkLight.state()), paused);
  const values = await page.evaluate(() => checkLight.cycle());
  console.log(values);
  assert.deepEqual(errors, []);
  assert.equal(values.hour, 12);
  assert.ok(values.lit > values.dark && values.noon > values.dark);
} finally {
  await browser?.close();
  await server.close();
}
