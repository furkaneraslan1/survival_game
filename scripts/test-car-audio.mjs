import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : 'chrome' });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    // Meter the actual game output without changing the system volume.
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(target, ...rest) {
      if (target === this.context.destination && this.context instanceof AudioContext) {
        const meter = this.context.createAnalyser();
        meter.fftSize = 4096;
        connect.call(this, meter);
        window.peak = () => {
          const data = new Float32Array(meter.fftSize);
          meter.getFloatTimeDomainData(data);
          return Math.max(...data);
        };
      }
      return connect.call(this, target, ...rest);
    };
  });
  await page.goto(server.resolvedUrls.local[0] + '?car&seed=827');
  const levels = await page.evaluate(async () => {
    const { createDriveMix } = await import('/car-audio.js');
    const rate = 48000;
    const ctx = new OfflineAudioContext(1, rate * 4, rate);
    const mix = createDriveMix(ctx);
    mix.update(0, false, 100, 0);
    mix.update(22, false, 100, .6);
    mix.update(22, true, 100, 1.2);
    mix.update(0, false, 0, 1.8);
    mix.impact(18, false, 2.6);
    mix.impact(18, true, 3.3);
    const samples = (await ctx.startRendering()).getChannelData(0);
    function measure(start, length) {
      const data = samples.subarray(Math.round(start * rate), Math.round((start + length) * rate));
      let energy = 0, high = 0, crossings = 0;
      for (let i=1; i<data.length; i++) {
        energy += data[i] ** 2;
        high += (data[i]-data[i-1]) ** 2;
        if (data[i] > 0 && data[i-1] <= 0) crossings++;
      }
      return { rms: Math.sqrt(energy / data.length), high, crossings };
    }
    return { idle: measure(.3,.25), fast: measure(.92,.25), brake: measure(1.5,.25),
      disabled: measure(2.4,.15), metal: measure(2.6,.25), infected: measure(3.3,.25) };
  });
  console.log(levels);
  assert.ok(levels.idle.rms > .005 && levels.fast.rms > levels.idle.rms);
  assert.ok(levels.fast.crossings > levels.idle.crossings);
  assert.ok(levels.brake.high > levels.fast.high * 1.5);
  assert.ok(levels.disabled.rms < .0001);
  assert.ok(levels.infected.rms > .01 && levels.metal.high > levels.infected.high * 2);
  await page.click('#choose');
  await page.click('#spawn');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.peak?.() > .01);
  await page.keyboard.press('i');
  await page.waitForFunction(() => peak() < .0001);
  await page.keyboard.press('i');
  await page.waitForFunction(() => peak() > .01);
  await page.keyboard.press('e');
  await page.waitForFunction(() => peak() < .0001);
  assert.deepEqual(errors, []);
  console.log('Engine, brake, impact, pause, resume and dismount audio passed');
} finally {
  await browser?.close();
  await server.close();
}
