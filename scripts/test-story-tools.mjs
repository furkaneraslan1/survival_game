import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { landmarks } from '../atlas/geography.mjs';

const server = await createServer({
  cacheDir: 'node_modules/.vite-tools-test',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch(
    process.env.BROWSER_PATH
      ? { executablePath: process.env.BROWSER_PATH }
      : { channel: process.platform === 'win32' ? 'msedge' : 'chrome' }
  );
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  page.setDefaultTimeout(18000);
  const errors = [],
    writes = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const account = { name: 'tester', revision: 0, seed: '827', state: null };
  await page.route('**/api/world/*', async (r) => {
    if (r.request().url().endsWith('/session')) return r.fulfill({ json: account });
    account.state = r.request().postDataJSON().state;
    writes.push(account.state);
    await r.fulfill({ json: { revision: ++account.revision } });
  });
  // Stop real-time progression. The game still processes the normal DOM and pointer-lock events.
  await page.route('**/chapter.js*', async (r) => {
    const response = await r.fetch();
    const body =
      (await response.text()).replace('renderer.setAnimationLoop(frame);', '') +
      `
      window.testRun={
        read:()=>({playing,health,stage,clock,x:p.x,z:p.z,y:p.y,wood:camp.wood,items:bag.items,backpack,
          flags:dev.flags,modified:dev.modified,time:watch.hour,near:nearby()?.text,condition:fleet.vehicles[0].condition,
          safe:sheltered(p),blocked:world.blocked(p.x,p.z,.32),partial:world.doors.map(d=>d.open),
          tests:infected.filter(e=>e.hp&&e.home.test).length,active:fleet.active?.root.name}),
        tick(n){for(let i=0;i<n;i++)if(playing)step(.04);draw();},
      };`;
    await r.fulfill({ response, body });
  });
  const read = () => page.evaluate(() => testRun.read());
  const tick = (n) => page.evaluate((n) => testRun.tick(n), n);
  const press = (k) => page.keyboard.press(k);
  const ready = () => page.waitForFunction(() => window.testRun?.read().playing);
  const panel = page.locator('#story-tools');
  const flag = (id) => panel.locator('[data-flag="' + id + '"]:visible').click();
  const tab = (i) => panel.locator('[data-tab="' + i + '"]').click();
  const command = async (id, success = true) => {
    await panel.locator('[data-cmd="' + id + '"]').click();
    assert.equal(
      await panel.locator('output').evaluate((e) => e.hasAttribute('data-error')),
      !success,
      id + ': ' + (await panel.locator('output').innerText())
    );
  };
  const open = async () => {
    await press('F2');
    await panel.waitFor();
  };
  const close = async () => {
    await press('F2');
    await ready();
  };
  await page.goto(server.resolvedUrls.local[0]);
  await page.click('#choose');
  await page.click('#spawn');
  await ready();
  await tick(124);
  await press('F4');
  assert.ok(await page.locator('#mission').isHidden());
  await press('F4');
  assert.ok(await page.locator('#mission').isVisible());
  await press('F3');
  assert.ok(await page.locator('#story-stats').isVisible());
  await open();
  await page.waitForFunction(() => document.querySelector('#profile-status').textContent.startsWith('Saved'));
  assert.equal((await read()).playing, false);
  assert.equal((await read()).modified, false);
  await tab(1);
  await page.fill('#tools-X', '9000');
  await command('go', false);
  assert.equal((await read()).modified, false);
  await tab(0);
  const baseline = writes.length;
  assert.ok(baseline);
  await flag('god');
  await flag('endless');
  await flag('lethal');
  await command('restore');
  await command('kit');
  await command('wood');
  await page.selectOption('#tools-item', 'water');
  await command('stack');
  const equipped = await read();
  assert.equal(equipped.health, 100);
  assert.equal(equipped.backpack, 'largePack');
  assert.equal(equipped.items.filter((t) => t === 'water').length, 11);
  assert.equal(equipped.wood, 102);
  assert.ok(equipped.flags.god && equipped.flags.lethal && equipped.modified);
  await tab(1);
  for (const [i, stage] of [0, 1, 2, 2, 2, 2, 2, 3].entries()) {
    await command('scene' + i);
    const s = await read();
    assert.equal(s.stage, stage);
    assert.ok(!s.blocked);
    assert.deepEqual(s.partial, [stage > 0, stage > 1, false]);
  }
  assert.equal((await read()).near, 'Speak to Mara');
  await command('parcel');
  await tab(2);
  await command('group', false);
  await close();
  await tick(1);
  await press('e');
  assert.equal((await read()).stage, 4);
  await open();
  await tab(1);
  for (const [i, site] of landmarks.slice(1).entries()) {
    await command('place' + i);
    const s = await read();
    assert.ok(s.safe && !s.blocked && Math.hypot(s.x - site.x, s.z - site.z) < 9, site.name);
    assert.equal(s.stage, 4);
  }
  await command('back');
  assert.ok(Math.abs((await read()).x - landmarks[3].x) < 9);
  console.log('Checked chapter jumps, refuge teleports, return, quest, god mode, equipment and supplies');
  await command('scene5');
  await tab(2);
  await command('clear');
  await flag('frozen');
  await page.selectOption('#tools-kind', 'brute');
  await command('group');
  assert.equal((await read()).tests, 5);
  await command('clear');
  assert.equal((await read()).tests, 0);
  await tab(3);
  await command('night');
  await flag('stopTime');
  await command('dent');
  assert.equal((await read()).condition, 75);
  await command('repair');
  assert.equal((await read()).condition, 100);
  await command('car');
  await command('toCar');
  assert.equal((await read()).near, 'Drive Ranger');
  await close();
  await tick(5);
  await press('e');
  assert.equal((await read()).active, 'Ranger');
  await open();
  await tab(1);
  await command('scene0', false);
  await close();
  await press('e');
  await open();
  await flag('flight');
  await close();
  const before = await read();
  await page.keyboard.down('Space');
  await tick(18);
  await page.keyboard.up('Space');
  assert.ok((await read()).y > before.y + 8);
  assert.equal((await read()).time, 22);
  await open();
  await flag('flight');
  assert.equal((await read()).flags.flight, false);
  await press('Escape');
  await ready();
  await press('m');
  await page.locator('#district-plan').click({ modifiers: ['Shift'] });
  await panel.waitFor();
  assert.match(await panel.locator('output').innerText(), /Map point/);
  await close();
  await page.evaluate(() => {
    document.exitPointerLock();
    window.dispatchEvent(new Event('pagehide'));
  });
  await page.waitForSelector('#start:visible');
  await page.click('#story-dev-pause');
  await panel.waitFor();
  await page.waitForTimeout(100);
  assert.equal(writes.length, baseline);
  assert.equal(account.state.story.player.wood, 0);
  assert.deepEqual(errors, []);
  console.log('Checked encounters, clock, Ranger, flight, pointer lock, map and save isolation');
} finally {
  await browser?.close();
  await server.close();
}
