// Deterministic gameplay checks, using the same fixed movement steps and keyboard
// events as a real traversal. Only this test controls the animation clock.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { routes, gate, spawn, steward } from '../story-route.mjs';
import { landmarks } from '../atlas/geography.mjs';

const server = await createServer({
  cacheDir: 'node_modules/.vite-chapter-test',
  server: { host: '127.0.0.1', port: 0, hmr: false },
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
  page.on('pageerror', (e) => {
    console.error(e.message);
    failures.push(e.message);
  });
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
      beam:()=>scene.children.some(o=>o.isSpotLight&&o.visible&&o.intensity>0),
      read:()=>({ x:p.x, z:p.z,y:p.y,clock,rest:player.userData.characterRig.restHeight,loaded:world.stream.loaded, health, stage, equipped, errand, room:roomAt(p), inRefuge:sheltered(p), gate:mainGate.block.enabled, items:bag.items,
        intruder:infected.some(z=>sheltered(z.actor.position)), kills,guardsFired:sentries.some(g=>g.next>0) }),
      step(count) { for(let i=0;i<count;i++) if(playing) step(.04); draw(); },
      walk(axis,goal) {
        goal=campus[axis]-goal;const sign=Math.sign(goal-p[axis]);
        for(let i=0;i<500 && playing && (goal-p[axis])*sign>.095;i++) step(.04);
        if(Math.abs(p[axis]-goal)>.27) throw Error('Route blocked at '+p.toArray()+' heading for '+axis+' '+goal+' stage '+stage+' hp '+health);
        draw();
      },
      travel(x,z) {
        yaw=Math.atan2(p.x-x,p.z-z);
        const point={x,z};
        let last=Infinity;
        for(let i=0;i<5000&&playing&&distance(p,point)>.14;i++){
          if(i%75===0){
            world.stream.seek(p.x,p.z);world.stream.pump(12);
            const d=distance(p,point);
            if(last-d<.01)break;
            last=d;
          }
          if(!swing && infected.some(({hp,actor:{position:q}})=>hp&&distance(q,p)<3.05 && (q.x-p.x)*(x-p.x)+(q.z-p.z)*(z-p.z)>0))document.dispatchEvent(new MouseEvent("mousedown",{button:0}));
          step(.04);
        }
        if(distance(p,point)>.25)throw Error('Crossing blocked at '+p.toArray()+' heading for '+[x,z]+' health '+health+' clock '+clock);
        draw();
      },
      checkGate() {
        const pursuer={x:gate.x,y:p.y,z:gate.z+2};
        for(let i=0;i<40;i++) world.move(pursuer,0,-.1,true);
        return !sheltered(pursuer) && !mainGate.block.enabled && pursuer.z<gate.z+1;
      },
      // Check the later compounds in isolation after the uninterrupted story traversal.
      checkRefuge({x,z}) {
        world.stream.seek(x,z);
        world.stream.pump(Infinity);
        if(world.blocked(x,z)||!sheltered({x,z}))return false;
        const pending=[[x,z]], seen=new Set();
        let perimeter=false;
        while(pending.length){
          const [u,v]=pending.pop();
          const key=u+','+v;
          if(seen.has(key))continue;
          seen.add(key);
          if(world.blocked(u,v,.72)){
            if(Math.abs(Math.hypot(u-x,v-z)-48)<1.5)perimeter=true;
            continue;
          }
          if(Math.hypot(u-x,v-z)>53){
            if(perimeter)return true;
            continue;
          }
          pending.push([u+1,v],[u-1,v],[u,v+1],[u,v-1]);
        }
        return false;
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
  async function travel({ x, z }) {
    await page.keyboard.down('w');
    await page.evaluate(([x, z]) => run.travel(x, z), [x, z]);
    await page.keyboard.up('w');
  }
  async function shot(id) {
    if (!process.env.STORY_SHOTS) return;
    await page.waitForTimeout(140);
    await page.screenshot({ path: 'assets/local/blackwood-' + id + '.jpg', quality: 94 });
  }
  for (const route of ['Laurel Avenue', 'Hospital bypass', 'Clinic delivery']) {
    const bypass = route === 'Hospital bypass';
    const detour = route === 'Clinic delivery';
    await page.goto(server.resolvedUrls.local[0] + (bypass ? '?story&night' : detour ? '?county' : ''));
    await page.click('#choose');
    await page.click('#spawn');
    await ready();
    await tick(124);
    assert.equal(await page.locator('#wake').isVisible(), false);
    assert.equal((await state()).stage, 0);
    assert.equal((await state()).x, spawn.x);
    assert.ok(Math.abs((await state()).rest) < 2);
    await shot(bypass ? 'ward-night' : 'ward');
    // 124 fixed steps advance the watch by just under four game minutes.
    assert.equal(await page.textContent('#watch time'), bypass ? '22:03' : '06:15');
    await press('l');
    await tick(1);
    assert.ok(await page.locator('#watch.lit').count());
    assert.ok(await page.evaluate(() => run.beam()));
    await press('l');
    assert.equal(await page.locator('#watch.lit').count(), 0);
    assert.equal(await page.evaluate(() => run.beam()), false);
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
    assert.ok((await state()).z < spawn.z + 7);
    await press('m');
    assert.ok(await page.locator('#route-map').isVisible());
    assert.ok(await page.locator('#campus-plan').isVisible());
    await page.locator('#campus-plan').evaluate((img) => img.decode());
    await page.click('#switch-plan');
    assert.ok(await page.locator('#district-plan').isVisible());
    assert.ok(await page.locator('#map-pin').isHidden());
    await shot('map');
    await page.click('#map-center');
    assert.match(await page.locator('#map-location').textContent(), /4.0×/);
    await shot('zoom');
    await page.click('#map-all');
    await press('m');
    await ready();
    await press('e');
    assert.equal((await state()).stage, 1);
    await tick(19);
    await walk('w', 18);
    await press('e');
    if (detour) {
      await walk('w', 14);
      await page.keyboard.down('Shift');
      await walk('a', -17);
      assert.equal((await state()).room, 'Reception');
      await walk('w', 12.15);
      await press('e');
      assert.equal(await page.locator('#transmission small').textContent(), 'Admissions log');
      await walk('s', 34.57);
      assert.equal((await state()).room, 'Patient records');
      await press('e');
      assert.equal((await state()).errand, 'requested');
      await walk('w', 14);
      await walk('d', 17);
      assert.equal((await state()).room, 'CT imaging');
      await walk('s', 35.56);
      assert.equal((await state()).room, 'Recovery bay');
      await press('e');
      assert.ok((await state()).items.includes('bandage'));
      await walk('w', 14);
      await walk('a', 0);
      await page.keyboard.up('Shift');
    }
    await walk('w', 12);
    await press('e');
    assert.equal((await state()).equipped, 'crowbar');
    await walk('w', 9);
    await press('e');
    await tick(19);
    assert.equal((await state()).stage, 2);
    await page.keyboard.down('Shift');
    await walk('w', 1.8);
    if (detour) {
      await walk('w', 1);
      await walk('d', 22.86);
      assert.equal((await state()).room, 'Laurel Pharmacy');
      await press('e');
      assert.equal((await state()).errand, 'carrying');
      await walk('a', 10.32);
      await walk('w', -16);
      await walk('d', 18);
      assert.equal((await state()).room, 'Northline Hotel');
      await walk('w', -19);
      await press('e');
      assert.equal(await page.locator('#transmission small').textContent(), 'Night porter’s ledger');
      await walk('s', -16);
      await walk('a', 10.32);
      await walk('s', 1.8);
      await walk('a', 0);
    }
    await shot('exit');
    await press('m');
    assert.ok(await page.locator('#district-plan').isVisible());
    await press('m');
    await ready();
    const line = routes[bypass ? 1 : 0];
    if (!detour) await page.keyboard.up('Shift');
    for (const [i, q] of line.slice(0, -1).entries()) {
      await travel(q);
      if (i === 2) await shot(bypass ? 'trail' : 'road');
    }
    await travel({ x: gate.x, z: gate.z + 3 });
    await shot('gate');
    await press('e');
    await tick(29);
    assert.ok(await page.evaluate(() => run.checkGate()));
    await travel({ x: gate.x, z: steward.z + 1 });
    await page.keyboard.up('Shift');
    await tick(50);
    const inside = await state();
    assert.ok(inside.inRefuge && inside.gate && inside.guardsFired && inside.kills > 0 && !inside.intruder);
    assert.equal(inside.stage, 3);
    assert.ok(inside.loaded > 100 && inside.loaded < 215);
    if (!detour) assert.ok(inside.clock > 300 && inside.clock < 600);
    await shot('inside');
    await press('m');
    assert.ok(await page.locator('#district-plan').isVisible());
    await page.click('#switch-plan');
    assert.ok(await page.locator('#map-pin').isHidden());
    await press('m');
    await ready();
    await press('e');
    await tick(170);
    assert.equal((await state()).stage, 4);
    if (detour) {
      assert.equal((await state()).errand, 'delivered');
      await press('e');
      assert.equal((await state()).items.filter((t) => t === 'medkit').length, 1);
    }
    assert.equal((await state()).health, inside.health);
    assert.equal((await state()).intruder, false);
    console.log(route, 'complete', inside);
    if (detour) {
      for (const site of landmarks.slice(2)) {
        assert.ok(
          await page.evaluate((site) => run.checkRefuge(site), site),
          site.name + ' needs a walkable entrance'
        );
      }
    }
  }
  assert.deepEqual(failures, []);
} finally {
  await browser?.close();
  await server.close();
}
