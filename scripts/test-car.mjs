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
  page.on('pageerror', console.error);
  await page.route('**/main.js*', async route => {
    const response = await route.fetch();
    await route.fulfill({response,body:await response.text() + `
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
        tick('KeyR',8);
        if (car.speed !== 0) throw Error('R should not reverse');
        const atRest = rotations();
        tick('KeyS',8);
        const reverse = car.speed;
        if (!rotations().every((a,i) => a < atRest[i])) throw Error('Incorrect reverse wheel motion');
        tick('KeyW',4);
        if (car.speed !== 0) throw Error('Failed to brake in reverse');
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
} finally {
  await browser?.close();
  await server.close();
}
