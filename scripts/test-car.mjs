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
        tick('KeyW',20);
        const distance = start.distanceTo(car.root.position);
        interact();
        if (!mounted) throw Error('Exited at speed '+distance);
        const angle = car.yaw;
        tick('KeyA',2);
        const turn = car.yaw-angle;
        tick('KeyS',12);
        const stopped = car.speed;
        tick('KeyR',8);
        const reverse = car.speed;
        tick('KeyS',10);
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
