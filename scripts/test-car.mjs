import { legacyFixture } from './legacy-fixture.mjs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const server = await createServer({ plugins: [legacyFixture()],server:{host:'127.0.0.1',port:0},logLevel:'error'});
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
        playing, seated: mounted?.vehicle === car,
        lamps: car.headlights.visible, tail: car.brake.emissive.r,
        torch: scene.children.some(o => o.isSpotLight && o.visible && o.intensity > 0),
        beams: car.headlights.children.filter(o => o.isSpotLight && o.intensity > 0).length,
        rear: car.rear.visible,
      });
      window.testRamming = () => {
        const save = snapshot();
        if (save.vehicles.length !== 2 || !vehicles[0].quad || vehicles[1] !== car) throw Error('Wrong vehicle roster');
        const expected = JSON.stringify(save.vehicles);
        save.vehicles.unshift(...Array(towns.length + 5).fill([12,13,0]));
        resumeWorld(save);
        if (JSON.stringify(snapshot().vehicles) !== expected) throw Error('Legacy parking mismatch');
        const start = car.root.position.clone(), heading = car.yaw;
        function crash(speed, hp, height = 0) {
          parkVehicle(car,start.x,start.z,heading);
          car.setCondition(100);
          car.speed = speed;
          const mesh = person(true);
          const range = Math.sign(speed)*2.45;
          const x = start.x - Math.sin(heading)*range, z = start.z - Math.cos(heading)*range;
          mesh.position.set(x,elevation(x,z)+height,z);
          const site = {kind:hp===4?'brute':'walker', active:true};
          const target = {mesh,hp,site,biteTime:1};
          zombies.push(target);
          driveCar(car,{},.04,()=>false,null,elevation,hitInfected);
          const loss = 100-car.condition;
          const actor = site.dead ? corpses.at(-1) : target;
          const impulse = actor.flight ? Math.hypot(actor.flight.vx,actor.flight.vz) : 0;
          if (height && (loss || impulse)) throw Error('Hit on different storey');
          if (!height) {
            if (!loss || !impulse || target.biteTime) throw Error('Impact missing');
            hitInfected(car);
            if (100-car.condition !== loss) throw Error('Duplicate contact damage');
            for (let i=0;i<32 && actor.flight;i++) advanceFlight(actor,.04);
            if (actor.flight || mesh.position.distanceTo(new THREE.Vector3(x,elevation(x,z),z)) < .1) throw Error('No landing');
          }
          if (site.dead) corpses.pop();
          else zombies.splice(zombies.indexOf(target),1);
          removeZombieMesh(mesh);
          return {loss,impulse,hp:target.hp,dead:!!site.dead};
        }
        const before = score;
        const slow = crash(4,2), fast = crash(19,2), reverse = crash(-5,2), brute = crash(10,4);
        crash(19,2,4);
        if (slow.hp !== 1 || reverse.hp !== 1 || !fast.dead || brute.hp !== 2 ||
            fast.impulse <= slow.impulse || fast.loss <= slow.loss || score !== before+10) throw Error('Ramming balance');
        return {slow,fast,reverse,brute};
      };
      window.testImpacts = () => {
        let naturalRise = 0;
        // Seek a clear uphill stretch on the actual seeded map.
        for (let x=100; x<800 && naturalRise<1; x+=10) {
          for (let z=-300; z<360 && naturalRise<1; z+=12) {
            if (elevation(x,z-8)-elevation(x,z)<1.3 || !carClear(x,z,0,carObstacle)) continue;
            parkVehicle(car,x,z,0);
            const base = car.root.position.y;
            for (let i=0;i<41;i++) driveCar(car,{KeyW:true},.04,carObstacle);
            naturalRise = car.root.position.y - base;
          }
        }
        if (naturalRise<1) throw Error('No uphill route completed');
        car.setCondition(100);
        const free = () => false;
        const hill = (x,z) => -z * .8 + x * .24;
        parkVehicle(car, 0, 0, 0);
        for (let i=0; i<30; i++) driveCar(car,{KeyW:true},.04,free,null,hill);
        if (car.root.position.y < 3 || Math.abs(car.root.rotation.z) < .1) throw Error('Hill traversal failed');
        const rise = car.root.position.y;
        const p = car.root.position;
        const cliff = p.z - 1;
        driveCar(car,{KeyW:true},.04,free,carImpact,(x,z)=>z < cliff ? 5 : 0);
        if (car.speed || car.condition === 100) throw Error('Cliff collision missing');
        const after = car.condition;
        for (let i=0;i<20;i++) driveCar(car,{KeyW:true},.04,()=>true,carImpact);
        if (after !== car.condition) throw Error('Repeated damage without movement');

        // Find a real trunk with a clear approach, then ram it twice.
        const tree = forest.trees.find(t => !t.hits &&
          carClear(t.x,t.z+3.1,0,carObstacle) &&
          carObstacle(t.x+.47,t.z+.2,.68,t.y) === t);
        if (!tree) throw Error('No test tree');
        const ram = speed => {
          parkVehicle(car,tree.x,tree.z+3.1,0);
          car.speed = speed;
          for(let i=0;i<12 && car.speed;i++) driveCar(car,{},.04,carObstacle,carImpact);
        };
        ram(5);
        if (tree.hits !== 1) throw Error('Low speed tree hit: '+tree.hits);
        ram(16);
        if (tree.hits !== 3 || carObstacle(tree.x,tree.z,.68,tree.y) === tree) throw Error('Tree still solid');
        const condition = snapshot().player.carCondition;
        if (condition >= after) throw Error('Damage not saved');
        const door = doors.find(d => d.doorBounds && !d.open && !d.strength);
        boardDoor(door,6);
        carImpact(door.doorBounds,8,8);
        if (door.strength !== 2) throw Error('Boards not damaged');
        carImpact(door.doorBounds,8,8);
        if (door.boards || door.strength) throw Error('Boards not removed');
        car.speed = 26;
        driveCar(car,{},.04,()=>true,carImpact);
        driveCar(car,{KeyW:true},.04,free,carImpact);
        if (car.condition || car.speed) throw Error('Disabled car still drives');
        updateWood(2);
        const before = wood;
        repairCar();
        if (car.condition !== 25 || wood !== before-2) throw Error('Repair failed');
        const repaired = car.condition;
        driveCar(car,{KeyW:true},.04,free);
        if (car.speed <= 0) throw Error('Repaired car still disabled');
        return {naturalRise,rise,condition,treeHits:tree.hits,repaired};
      };
      window.testCar = () => {
        const start = car.root.position.clone();
        const tick = (key,n) => {
          clearKeys();
          keys[key] = true;
          for (let i=0;i<n;i++) updateMountedVehicle(.04);
          clearKeys();
        };
        if (nearbyVehicle() !== car) throw Error('Car too far: '+start.distanceTo(player.position));
        interact();
        if (mounted?.vehicle !== car) throw Error('Unable to enter');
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
    if (query === '?seed=827') console.log(await page.evaluate(()=>window.testRamming()));
    if (query.includes('car')) console.log(await page.evaluate(()=>window.testImpacts()));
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
