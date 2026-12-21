import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const server = await createServer({
  cacheDir: 'node_modules/.vite-motor-test',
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
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text());
      console.error(m.text());
    }
  });
  const session = {
    name: 'tester',
    seed: '827',
    state: { player: { wood: 74 }, vehicles: [[3, 5, 7]] },
    revision: 0,
  };
  await page.route('**/api/world/*', async (r) => {
    if (r.request().url().endsWith('/session')) return r.fulfill({ json: session });
    const { state } = r.request().postDataJSON();
    assert.deepEqual(Object.keys(state), ['story']);
    Object.assign(session.state, state);
    return r.fulfill({ json: { revision: ++session.revision } });
  });
  await page.route('**/chapter.js*', async (r) => {
    const response = await r.fetch();
    const body =
      (await response.text()).replace('renderer.setAnimationLoop(frame);', '') +
      `
      window.check={
        read:()=>({playing,stage,x:p.x,z:p.z,wood:camp.wood,active:fleet.active?.root.name,lights:fleet.driving?.headlights.visible,speed:fleet.active?.speed,condition:fleet.vehicles[0].condition,parts:camp.save().length,action:nearby()?.text}),
        tick(n){for(let i=0;i<n;++i)if(playing)step(.04);draw()},
        damage(){fleet.driving.setCondition(55)},
        supplies(){camp.gather(12);bag.add("water")},
      };`;
    await r.fulfill({ response, body });
  });
  const read = () => page.evaluate(() => check.read());
  const press = (k) => page.keyboard.press(k);
  const tick = (n) => page.evaluate((n) => check.tick(n), n);
  const hold = async (k, n) => {
    await page.keyboard.down(k);
    await tick(n);
    await page.keyboard.up(k);
  };
  async function spawn(query) {
    await page.goto(server.resolvedUrls.local[0] + query);
    await page.click('#choose');
    assert.equal(await page.locator('#chapter-link,#county-link').count(), 0);
    await page.click('#spawn');
    await page.waitForFunction(() => window.check?.read().playing);
    await tick(124);
  }
  async function exitHospital() {
    await hold('w', 47);
    await press('e');
    await tick(20);
    await hold('w', 127);
    await press('e');
    await tick(20);
    assert.equal((await read()).stage, 2);
  }
  await spawn('?car&seed=827');
  await exitHospital();
  await hold('w', 165);
  await hold('a', 12);
  console.log('At salvage', await read());
  await press('e');
  assert.equal((await read()).wood, 2);
  await hold('a', 5);
  await hold('w', 7);
  console.log('At Ranger', await read());
  await press('l');
  await press('e');
  assert.equal((await read()).active, 'Ranger');
  await press('l');
  await tick(10);
  assert.equal((await read()).lights, true);
  await page.evaluate(() => check.damage());
  await press('t');
  assert.equal((await read()).condition, 80);
  assert.equal((await read()).wood, 0);
  const start = await read();
  await hold('w', 92);
  const driving = await read();
  console.log('Driving', driving);
  assert.ok(driving.x - start.x > 24);
  if (process.env.STORY_SHOTS) await page.screenshot({ path: 'assets/local/merged-ranger.jpg' });
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForFunction(() => document.querySelector('#profile-status').textContent.startsWith('Saved'));
  assert.equal(session.state.story.vehicles[0].mounted, true);
  await spawn('?county');
  const restored = await read();
  assert.equal(restored.active, 'Ranger');
  assert.ok(driving.condition < 80, 'Ramming an infected should damage the Ranger');
  assert.equal(restored.condition, driving.condition);
  assert.equal(restored.lights, true);
  assert.equal(restored.x, driving.x);
  await press('e');
  await tick(5);
  assert.equal((await read()).active, undefined);
  assert.ok(await page.locator('#watch.lit').count());
  await hold('a', 32);
  await page.evaluate(() => check.supplies());
  await press('b');
  await press('1');
  await page.waitForFunction(() => check.read().playing);
  await press('e');
  console.log('Shelter', await read());
  assert.equal((await read()).parts, 1);
  await press('z');
  assert.equal((await read()).parts, 0);
  await press('9');
  await press('e');
  await press('x');
  await hold('w', 5);
  await press('e');
  await page.waitForSelector('#storage-view:visible', { timeout: 3000 });
  await page.locator('#pack-items button').first().click();
  assert.equal(await page.locator('#chest-items button').count(), 1);
  await page.locator('#chest-items button').first().click();
  assert.equal(await page.locator('#pack-items button').count(), 1);
  await press('e');
  await page.waitForFunction(() => check.read().playing);
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForFunction(() => document.querySelector('#profile-status').textContent.startsWith('Saved'));
  delete session.state.story;
  await spawn('');
  await exitHospital();
  await hold('w', 135);
  await hold('d', 12);
  console.log('At ATV', await read());
  await press('e');
  assert.equal((await read()).active, 'Marshstalker');
  const atv = await read();
  await hold('w', 32);
  assert.ok((await read()).z - atv.z > 7);
  if (process.env.STORY_SHOTS) await page.screenshot({ path: 'assets/local/merged-atv.jpg' });
  await hold('s', 23);
  await press('e');
  assert.equal((await read()).active, undefined);
  assert.deepEqual(session.state.player, { wood: 74 });
  assert.deepEqual(errors, []);
  console.log('Hospital exits, wood, Ranger, lights, repairs, Story save, building, ATV passed');
} finally {
  await browser?.close();
  await server.close();
}
