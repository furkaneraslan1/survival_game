import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const server = await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
let browser;
try {
  await server.listen();
  browser = await chromium.launch(process.env.BROWSER_PATH ? {executablePath: process.env.BROWSER_PATH} :
    {channel: process.platform === 'win32' ? 'msedge' : 'chrome'});
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Shader Error|WebGL.*ERROR/.test(m.text())) errors.push(m.text()); });
  await page.route('**/main.js*', async route => {
    const response = await route.fetch();
    await route.fulfill({response,body:await response.text() + `
      window.carState = () => ({
        playing, seated: mounted?.bike === car,
        lamps: car.headlights.visible, tail: car.brake.emissive.r,
        torch: scene.children.some(o => o.isSpotLight && o.visible && o.intensity > 0),
        beams: car.headlights.children.filter(o => o.isSpotLight && o.intensity > 0).length,
        rear: car.rear.visible,
      });
      window.testCar = () => {
        const start = car.root.position.clone();
        const tick = (key,n) => {
          clearKeys();
          keys[key] = true;
          for (let i=0;i<n;i++) updateMountedBicycle(.04);
          clearKeys();
        };
        if (nearbyBicycle() !== car) throw Error('Car too far: '+start.distanceTo(player.position));
        interact();
        if (mounted?.bike !== car) throw Error('Unable to enter');
        const rotations = () => car.wheels.map(w => w.wheel.rotation.x);
        const initial = rotations();
        tick('KeyW',20);
        const forward = rotations().every((a,i) => a > initial[i]);
        const beforeTurn = rotations();
        const distance = start.distanceTo(car.root.position);
        interact();
        if (!mounted) throw Error('Exited at speed '+distance);
        const angle = car.yaw;
        tick('KeyA',2);
        const turn = car.yaw-angle;
        const steered = car.wheels.every(w => w.front ? w.pivot.rotation.y > 0 : w.pivot.rotation.y === 0);
        const arcs = rotations().map((a,i) => a - beforeTurn[i]);
        if (!forward || !steered || arcs[0] <= arcs[2]) throw Error('Incorrect forward wheel motion');
        tick('KeyS',8);
        const stopped = car.speed;
        if (!car.brake.emissive.r || car.reverse.emissive.r || !car.rear.intensity) throw Error('Missing brake lights');
        tick('KeyR',8);
        if (car.speed !== 0) throw Error('R should not reverse');
        const atRest = rotations();
        tick('KeyS',8);
        const reverse = car.speed;
        if (!car.reverse.emissive.b || car.brake.emissive.r || !car.rear.intensity) throw Error('Missing reverse lights');
        if (!rotations().every((a,i) => a < atRest[i])) throw Error('Incorrect reverse wheel motion');
        tick('KeyW',4);
        if (car.speed !== 0 || car.reverse.emissive.b || !car.brake.emissive.r) throw Error('Failed to brake in reverse');
        const parked = rotations();
        driveCar(car, {KeyW:true}, .04, () => true);
        if (rotations().some((a,i) => a !== parked[i])) throw Error('Blocked wheels moved');
        interact();
        return {distance,turn,stopped,reverse,exited:!mounted && !touchesCar(player.position.x,player.position.z,player.position.y)};
      };
    `});
  });
  for (const query of ['?seed=827','?car&seed=827']) {
    await page.goto(server.resolvedUrls.local[0]+query);
    await page.waitForFunction(()=>window.testCar);
    const result = await page.evaluate(()=>window.testCar());
    console.log(query,result);
    assert.ok(result.distance > 1 && result.turn > 0 && result.stopped === 0 && result.reverse < 0 && result.exited);
  }
  await page.goto(server.resolvedUrls.local[0] + '?night&car&seed=827');
  await page.click('#choose');
  await page.click('#spawn');
  await page.waitForFunction(() => carState().playing);
  await page.keyboard.press('l');
  await page.waitForFunction(() => carState().torch);
  await page.keyboard.press('e');
  await page.waitForFunction(() => carState().seated && !carState().torch);
  assert.match(await page.textContent('#watch'), /Headlights/);
  for (const on of [true, false, true]) {
    await page.keyboard.press('l');
    await page.waitForFunction(value => carState().lamps === value && !!carState().tail === value, on);
    const state = await page.evaluate(() => carState());
    assert.equal(state.beams, 2);
    assert.equal(state.torch, false);
  }
  await page.keyboard.press('e');
  await page.waitForFunction(() => !carState().seated && carState().torch);
  const parked = await page.evaluate(() => carState());
  assert.ok(!parked.lamps && !parked.tail && !parked.rear);
  assert.match(await page.textContent('#watch'), /Flashlight/);
  assert.deepEqual(errors, []);
  console.log('Night driving lights and flashlight handoff passed');
} finally {
  await browser?.close();
  await server.close();
}
