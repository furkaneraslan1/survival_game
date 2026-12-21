// Deterministic gameplay checks, using the same fixed movement steps and keyboard
// events as a real traversal. Only this test controls the animation clock.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const server = await createServer({
  cacheDir: 'node_modules/.vite-chapter-test',
  server: { host: '127.0.0.1', port: 0 },
  logLevel: 'error',
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch(
    process.env.BROWSER_PATH
      ? { executablePath: process.env.BROWSER_PATH }
      : { channel: process.env.CAST_BROWSER || (process.platform === 'win32' ? 'msedge' : 'chrome') }
  );
  const page = await browser.newPage({ viewport: { width: 1024, height: 690 } });
  const failures = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (m) => {
    if (/WebGL.*ERROR|Shader Error/.test(m.text())) failures.push(m.text());
  });
  await page.route('**/chapter.js*', async (route) => {
    const response = await route.fetch();
    const source =
      (await response.text()).replace('renderer.setAnimationLoop(frame);', '') +
      `
    window.run = {
      playing:()=>playing,
      read:()=>({ x:p.x, z:p.z, health, stage, equipped, inRefuge:sheltered(p), gate:mainGate.block.enabled, items:bag.items,
        intruder:infected.some(z=>sheltered(z.actor.position)), kills:infected.filter(e=>!e.hp).length }),
      step(count) { for(let i=0;i<count;i++) if(playing) step(.04); draw(); },
      walk(axis,goal) {
        const sign=Math.sign(goal-p[axis]);
        for(let i=0;i<500 && playing && (goal-p[axis])*sign>.095;i++) step(.04);
        if(Math.abs(p[axis]-goal)>.27) throw Error('Route blocked at '+p.toArray()+' heading for '+axis+' '+goal+' stage '+stage+' hp '+health);
        draw();
      },
      checkGate() {
        const pursuer={x:0,z:-70};
        for(let i=0;i<40;i++) world.move(pursuer,0,-.1,true);
        return !sheltered(pursuer) && !mainGate.block.enabled && pursuer.z<-71;
      }
    };`;
    await route.fulfill({ response, body: source });
  });
  const press = (key) => page.keyboard.press(key);
  const state = () => page.evaluate(() => run.read());
  const tick = (count) => page.evaluate((n) => run.step(n), count);
  const ready = () => page.waitForFunction(() => window.run?.playing());
  async function walk(key, goal) {
    await page.keyboard.down(key);
    await page.evaluate(([axis, goal]) => run.walk(axis, goal), ['ad'.includes(key) ? 'x' : 'z', goal]);
    await page.keyboard.up(key);
  }
  for (const garden of [false, true]) {
    await page.goto(server.resolvedUrls.local[0] + (garden ? '?story&night' : '?story'));
    await page.click('#choose');
    await page.click('#spawn');
    await ready();
    await tick(124);
    assert.equal(await page.locator('#wake').isVisible(), false);
    assert.equal((await state()).stage, 0);
    assert.equal(await page.textContent('#watch time'), garden ? '22:00' : '16:00');
    await press('l');
    await tick(1);
    assert.ok(await page.locator('#watch.lit').count());
    await press('l');
    assert.equal(await page.locator('#watch.lit').count(), 0);
    await walk('w', 30);
    await press('e');
    assert.deepEqual((await state()).items, ['bandage']);
    await press('i');
    await page.locator('#inventory-slots button').first().click({ button: 'right' });
    assert.equal((await state()).health, 95);
    await press('i');
    await ready();
    await walk('w', 25.55);
    await page.keyboard.down('w');
    await tick(6);
    await page.keyboard.up('w');
    assert.ok((await state()).z > 25);
    await press('m');
    assert.ok(await page.locator('#route-map').isVisible());
    await press('m');
    await ready();
    await press('e');
    assert.equal((await state()).stage, 1);
    await tick(19);
    await walk('w', 18);
    await press('e');
    await walk('w', 12);
    await press('e');
    assert.equal((await state()).equipped, 'crowbar');
    await walk('w', 9);
    await press('e');
    await tick(19);
    assert.equal((await state()).stage, 2);
    await page.keyboard.down('Shift');
    await walk('w', 1.8);
    if (garden) {
      await walk('a', -14.6);
      await walk('w', -60.4);
      await walk('d', 0);
    } else {
      await walk('d', 1.45);
      await walk('w', -15);
      await walk('a', 0);
      await walk('w', -35);
      await walk('a', -1.6);
      await walk('w', -44);
      await walk('d', 0);
    }
    await walk('w', -69);
    await press('e');
    await tick(29);
    assert.ok(await page.evaluate(() => run.checkGate()));
    await walk('w', -84);
    await page.keyboard.up('Shift');
    await tick(50);
    const inside = await state();
    assert.ok(inside.inRefuge && inside.gate && inside.kills > 0 && !inside.intruder);
    assert.equal(inside.stage, 3);
    await press('e');
    await tick(170);
    assert.equal((await state()).stage, 4);
    assert.equal((await state()).health, inside.health);
    assert.equal((await state()).intruder, false);
    console.log(garden ? 'Memorial Garden' : 'Laurel Avenue', 'complete', inside);
  }
  assert.deepEqual(failures, []);
} finally {
  await browser?.close();
  await server.close();
}
