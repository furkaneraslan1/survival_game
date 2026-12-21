import { riverPlan } from '../generation.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

// Appended to the served module in this browser only. Exercise the game's real
// placement, movement and collision code without shipping test controls.
async function scenario() {
  const looks = new Set(population.map(site => site.look).filter(Number.isInteger));
  const encounters = population.filter(site => site.priority && !site.code);
  population.length = 0;
  const results = [];
  function check(condition, description) {
    if (!condition) throw new Error(description);
    results.push(description);
  }
  function stand(x, y, z, angle = 0, tilt = .18) {
    player.position.set(x, y, z);
    velocity.setScalar(0);
    yaw = angle;
    pitch = tilt;
  }
  function place(type, rotate = 0) {
    setBuildMode(type);
    buildRotation = rotate;
    const site = buildSite(type);
    const before = wood;
    check(tryBuild(), type + ' at ' + site.key + ' ' + site.issue);
    check(wood === before - buildPieces[type].cost, type + ' cost');
    return structures.get(site.key);
  }
  function reject(type) {
    setBuildMode(type);
    const before = wood;
    check(!tryBuild() && before === wood, 'Reject invalid ' + type + ' without charging');
  }
  function toggle() {
    interact();
    for (let i = 0; i < 45 && doorMotion; i++) advanceDoor(.04);
  }
  const camps = clearings.filter(([x]) => Math.abs(x) > 600);
  check(camps.length === 4, 'Four outer forest camps');
  for (const [x, z] of camps) {
    stand(x, elevation(x, z), z);
    place('floor');
    check(undoBuild(), 'Remove camp floor');
  }
  stand(10.5, 0, 235.5, -Math.PI / 2);
  reject('stairs');
  const deck = place('floor');
  check(deck.pier && deck.bounds.length === 5, 'Floor with four pilings');
  reject('floor');
  stand(deck.x, deck.base, deck.z, -Math.PI / 2);
  const next = place('floor');
  for (const [dx, dz] of buildDirections) {
    stand(next.x, next.base, next.z, Math.atan2(-dx, -dz));
    const { door, x, z, base } = place('doorway');
    for (const side of [-1, 1]) {
      stand(x + dx * side * .6, base, z + dz * side * .6);
      check(blocked(x, z, .35, base), 'Closed door blocks passage');
      toggle();
      check(door.open && !blocked(x, z, .35, base), 'Open door ' + [dx, dz, side]);
      toggle();
      check(!door.open, 'Close door from same side');
    }
  }
  stand(next.x, next.base, next.z, 0);
  const roof = place('roof');
  check(roof.x === next.x && roof.z === next.z, 'Roof snaps above the enclosed room');
  reject('roof');
  check(undoBuild() && !mapBuildings.includes(roof.marker), 'Undo removes roof map marker');
  check(undoBuild() && builtDoors.length === 3, 'Undo removes interactive door');
  check(!blocked(next.x - 1.5, next.z, .35, next.base), 'Undo clears door collision');
  reset();
  check(!undoBuild(), 'Reset clears history');
  const initialBounds = walls.length;
  stand(10.5, 0, 235.5, -Math.PI / 2);
  place('floor');
  stand(13.5, .14, 235.5, -Math.PI / 2);
  place('floor');
  place('wall');
  reject('stairs');
  reset();
  stand(10.5, 0, 235.5, -Math.PI / 2);
  place('floor');
  stand(13.5, .14, 235.5, -Math.PI / 2);
  place('floor');
  place('stairs');
  reject('wall');
  reject('rail', 2);
  const walk = sign => {
    for (let i = 0; i < 40; i++) moveOnGround(player.position, new THREE.Vector3(.1 * sign, 0, 0));
  };
  walk(1);
  check(Math.abs(player.position.y - 2.69) < .01, 'Ascend to the landing');
  pitch = -.5;
  const upper = place('floor');
  check(upper.x === 19.5 && upper.level === 1, 'Snap the upper floor to the stair exit');
  stand(upper.x, upper.base, upper.z, Math.PI / 2);
  reject('windowWall');
  yaw = 0;
  const frame = place('windowWall');
  const paneCenter = new THREE.Vector3(frame.x, frame.base + 1.53, frame.z);
  const glazed = () => nearbyWalls(frame.x, frame.z).some(box => box.containsPoint(paneCenter));
  check(!glazed(), 'Frame starts open');
  place('window');
  check(frame.type === 'window' && glazed(), 'Glaze a frame');
  reject('window');
  yaw = Math.PI;
  const wall = place('wall');
  place('window');
  check(wall.type === 'window', 'Retrofit a wall');
  place('roof');
  check(undoBuild() && undoBuild(), 'Undo roof and glass');
  check(structures.get(wall.key).type === 'wall', 'Restore plain wall');
  check(undoBuild() && undoBuild(), 'Undo wall and second glass pane');
  check(structures.get(frame.key).type === 'windowWall', 'Restore open frame');
  check(!glazed(), 'Window opening clears');
  check(undoBuild(), 'Remove frame');
  walk(-1);
  walk(-1);
  check(player.position.y < .2 && player.position.x < 13, 'Descend to the bank');
  check(!undoBuild(), 'Reject undo beyond six metres');
  stand(14.5, .14, 235.5);
  for (let i = 0; i < 4; i++) check(undoBuild(), 'Undo deck piece ' + i);
  check(wood === 150 && !structures.size && walls.length === initialBounds, 'Restore all wood and wall bounds');
  reset();
  stand(10.5, 0, 235.5, -Math.PI / 2);
  const base = place('floor');
  stand(base.x, base.base, base.z);
  reject('roof');
  for (let rotation = 0; rotation < 4; rotation++) {
    stand(base.x, base.base, base.z, 0, 1.15);
    const rail = place('rail', rotation);
    check(blocked(rail.x, rail.z, .35, base.base), 'Railing blocks movement');
    check(!blocked(rail.x, rail.z, .35, base.base + 1), 'Railing clears at jump height');
  }
  reject('roof');
  updateWood(-wood);
  stand(10.5, 0, 235.5, Math.PI);
  reject('floor');
  reset();
  check(wood === 150 && !structures.size && !buildHistory.length, 'Clean restart');
  check(lootItems.every(({ mesh }) => {
    const { x, y, z } = mesh.position;
    return y - walkingHeight(x, z, y) > .35;
  }), 'All exposed loot is raised above the walking surface');
  const walkTo = (x, z, label) => {
    const p = player.position;
    const step = new THREE.Vector3(x-p.x, 0, z-p.z);
    const count = Math.ceil(step.length()/.09);
    step.divideScalar(count);
    for (let i = 0; i < count; i++) moveOnGround(p, step);
    check(Math.hypot(p.x-x, p.z-z)<.02 && !airborne, label + ' at ' + p.toArray());
  };
  const closed = doors.filter(door => !door.open);
  for (const door of closed) setDoor(door, true);
  // Flood from the perimeter using the player's real clearance and step limit.
  for (const b of mapBuildings) {
    if (b.built || b.metro || (b.cellar && !b.hut)) continue;
    const name = [b.code, b.x, b.z].join('/');
    const w = Math.ceil(b.width * 2) + 4, d = Math.ceil(b.depth * 2) + 4;
    const seen = new Set(), queue = [];
    function visit(i, j, base) {
      const k = i * 1000 + j;
      if (Math.abs(i) > w || Math.abs(j) > d || seen.has(k)) return;
      const x = b.x + i / 4, z = b.z + j / 4;
      const y = walkingHeight(x, z, base);
      if (Math.abs(base - y) > .45 || !canWalkAt(x, z, base)) return;
      seen.add(k);
      queue.push([i, j, x, y, z]);
    }
    for (const sign of [-1, 1]) {
      for (let i = -w; i <= w; i++) visit(i, sign * d, 0);
      for (let j = -d; j <= d; j++) visit(sign * w, j, 0);
    }
    let success = false;
    for (const [i, j, x, y, z] of queue) {
      visit(i - 1, j, y);
      visit(i + 1, j, y);
      visit(i, j - 1, y);
      visit(i, j + 1, y);
      if (i % 2 || j % 2 || roomAt(x, z, y) !== b) continue;
      player.position.set(x, y, z);
      pitch = .55;
      for (let r = 0; r < 4 && !success; r++) {
        yaw = r * Math.PI / 2;
        for (buildRotation = 0; buildRotation <= 1; buildRotation++) {
          if (!buildSite('camp').issue) {
            success = true;
            break;
          }
        }
      }
      if (success) break;
    }
    check(success, 'Reach an indoor bed site from outside ' + name);
  }
  for (const door of closed) setDoor(door, false);
  buildRotation = 0;
  function testUndergroundCamp(label) {
    const p = player.position;
    check(p.y < -2 && !!roomAt(p.x, p.z, p.y), 'Recognise ' + label);
    for (let r = 0; r < 8; r++) {
      yaw = r * Math.PI / 4;
      for (const tilt of [.5, .2, .75]) for (const rotation of [0, 1]) {
        pitch = tilt;
        buildRotation = rotation;
        if (buildSite('camp').issue) continue;
        const camp = place('camp', rotation);
        check(camp.base === p.y && undoBuild(), 'Place and remove camp in ' + label);
        setBuildMode(null);
        return;
      }
    }
    throw Error('No camp near ' + label + ' at ' + p.toArray());
  }
  stand(bunkerRoom.x, 0, bunkerRoom.z + 1.5);
  await updateModels(player.position);
  check(useBunker(player.position), 'Enter bunker');
  testUndergroundCamp('bunker');
  check(useBunker(player.position), 'Exit bunker');
  for (const h of shelters) {
    stand(h.x, 0, h.z + 9);
    check(nearbyDoor() === h.entry && blocked(h.x, h.z + 8), 'Closed forest door');
    setDoor(h.entry, true);
    walkTo(h.x, h.z + 6.5, 'Hut ' + h.style);
    check(roomAt(h.x, h.z + 6.5, 0)?.hut, 'Hut allows interior construction');
    if (h.generated) {
      const mid = (8 + h.rear) / 2;
      walkTo(h.x, h.z + mid + 1, 'Clear front room');
      walkTo(h.x + h.gap, h.z + mid + 1, 'Align with opening');
      walkTo(h.x + h.gap, h.z + mid - 1, 'Reach rear room');
      walkTo(h.x, h.z + mid - 1, 'Reach rear aisle');
      stand(h.x, 0, h.z + mid - 1, 0, .45);
      place('camp');
      check(undoBuild(), 'Pack forest camp');
      // Add a new room to the outer wall, then furnish its raised floor.
      stand(h.x + h.half + 4.5, 0, h.z + h.rear + 1.9, Math.PI / 2, .05);
      const bay = place('annex');
      check(bay.marker.annex && walkingHeight(bay.x, bay.z, 0) === bay.base, 'Covered floor supported');
      reject('annex');
      walkTo(bay.x + 1.2, bay.z, 'Step onto extension');
      pitch = .71;
      const stash = place('storage');
      check(stash.base === bay.base, 'Furnish extension');
      check(undoBuild() && undoBuild() && !annexes.size, 'Recover extension and storage');
    }
    if (h.cellar) {
      walkTo(h.x, h.z - 2, 'Walk down cabin stairs');
      testUndergroundCamp('hut cellar');
      walkTo(h.x, h.z + 6.5, 'Return from hut cellar');
    }
    setDoor(h.entry, false);
  }
  const studio = mapBuildings.find(b => b.code === 'CT00');
  stand(studio.x + studio.width / 2 + 4.5, 0, studio.z, Math.PI / 2, .05);
  const porch = place('annex');
  check(porch.x > studio.x && porch.z === studio.z, 'Attach extension to city studio');
  check(undoBuild(), 'Remove city extension');
  for (const shop of mapBuildings.filter(b => ['ST5', 'ST6'].includes(b.code))) {
    stand(shop.x, 0, shop.z + 7);
    walkTo(shop.x, shop.z + 5, shop.code);
  }
  setDoor(pilot.door, true);
  stand(pilot.x, 0, pilot.z + 9);
  walkTo(pilot.x, pilot.z + 7, 'ST7');
  setDoor(pilot.door, false);
  stand(farmSite.x, 0, farmSite.z - 3);
  walkTo(farmSite.x, farmSite.z + 3, 'UNI5');
  const wx = workshop.x, wz = workshop.z;
  stand(wx - 1.56, 0, wz + 7);
  await updateModels(player.position);
  const { entry, chest: cache } = workshopSite;
  check(scene.getObjectByName('RW01') && entry.hinge.getObjectByName('Door') && cache.lid.getObjectByName('Lid'), 'Workshop streamed');
  walkTo(entry.front, wz + 3, 'Climb porch');
  check(nearbyDoor() === entry && blocked(entry.front, entry.z, .35, .19), 'Workshop closed');
  setDoor(entry, true);
  walkTo(entry.front, wz + .5, 'Enter workshop');
  walkTo(wx + 1.55, wz + .5, 'Reach workshop chest');
  check(nearbyChest() === cache && cache.contents.includes('AX03'), 'Search workshop chest');
  check(blocked(wx + 2.96, wz, .35, .19), 'Solid workshop wall');
  for (const center of bays) {
    stand(garages.x + 6, 0, garages.z + center);
    await updateModels(player.position);
    check(scene.getObjectByName('RE02') && !scene.getObjectByName('RW01'), 'Stream open garages');
    walkTo(garages.x - 1, garages.z + center, 'Enter garage');
    check(blocked(garages.x - 2.71, garages.z + center, .35, 0), 'Garage rear wall');
  }
  stand(entry.front, .18, wz + 3);
  await updateModels(player.position);
  check(entry.open && entry.hinge.getObjectByName('Door') && !blocked(entry.front, entry.z, .35, .19), 'Door survives streaming');
  setDoor(entry, false);
  const hx = hospital.x, hz = hospital.z;
  check(mapBuildings.every(b => b.enterable || b.built), 'Every mapped site has an entrance');
  const balance = wood;
  updateWood(40);
  for (const base of [clinicGround, clinicGround + clinicRise]) {
    stand(hx + 2, base, hz, Math.PI / 2);
    const storage = place('storage');
    check(storage.base === base && storage.chest.built, 'Store items on the actual hospital floor');
    reject('camp');
    check(undoBuild(), 'Remove empty indoor chest');
    const camp = place('camp');
    check(campsites.has(camp) && mapBuildings.includes(camp.marker), 'Mark active shelter');
    stand(hx + .75, base, hz);
    setBuildMode(null);
    vitals.stamina = 2;
    vitals.exhausted = true;
    useCamp();
    check(vitals.stamina === 100 && !vitals.exhausted, 'Rest beside a sheltered bed');
    check(undoBuild() && !campsites.size && !mapBuildings.includes(camp.marker), 'Dismantle shelter');
    stand(hx + 2, base, hz, Math.PI / 2);
    const partition = place('doorway');
    check(blocked(partition.x, partition.z, .35, base), 'Close off ward');
    setBuildMode(null);
    stand(partition.x + 1, base, hz, Math.PI / 2);
    reinforceDoor();
    check(partition.door.strength === 6 && partition.door.boards.parent === scene, 'Reinforce a closed door');
    interact();
    check(!doorMotion && !partition.door.open, 'Boards prevent opening');
    reinforceDoor();
    check(!partition.door.boards, 'Reclaim boards');
    updateWood(1);
    const attacker = { mesh: new THREE.Group() };
    attacker.mesh.position.set(partition.x - .65, base, hz);
    for (let strike = 0; strike < 3; strike++) {
      partition.door.nextHit = 0;
      check(assaultDoor(attacker), 'Strike partition from the other side');
    }
    check(partition.door.open, 'Force latch after three strikes');
    walkTo(hx - 1.6, hz, 'Walk through new partition');
    check(undoBuild(), 'Dismantle interior door');
    stand(hx + 4.8, base, hz, Math.PI, -.3);
    if (base === clinicGround) reject('storage');
  }
  check(wood === balance + 40, 'Indoor undo refunds all wood');
  updateWood(-40);
  setBuildMode(null);
  Object.assign(vitals, freshVitals());
  const wardLoot = lootItems.filter(item => inHospital(item.mesh.position.x, item.mesh.position.z));
  check(wardLoot.filter(item => item.type === 'medkit').length === 8, 'Hospital first aid reserve');
  check(wardLoot.filter(item => item.type === 'bandage').length === 10, 'Hospital bandage reserve');
  const reachedSupplies = new Set();
  const visitClinic = (x, z, label) => walkTo(hx + x, hz + z, label);
  stand(hx + 14, 0, hz);
  visitClinic(5, 0, 'Emergency entrance');
  check(blocked(hx + 4.8, hz + 3.55, .35, clinicGround), 'Solid reception desk');
  for (const upstairs of [false, true]) {
    const y = clinicGround + (upstairs ? clinicRise : 0);
    for (const x of [5.18, -1.68]) {
      visitClinic(x, 0, 'Reach room doorway');
      for (const side of [-1, 1]) {
        if (!upstairs && side === 1 && x > 0) continue;
        visitClinic(x, side * 3.34, 'Pass ward doorway');
        const aisle = upstairs && side < 0 && x > 0 ? 3.78 : x;
        visitClinic(aisle, side * 3.34, 'Align with supply aisle');
        visitClinic(aisle, side * 6.92, 'Reach medical counter');
        for (const item of wardLoot) {
          const p = item.mesh.position;
          if (Math.abs(p.y - y - 1.05) > .01 || Math.abs(p.x - hx - x) > 2 || (p.z - hz) * side < 0) continue;
          visitClinic(p.x - hx, side * 6.92, 'Approach ' + item.type);
          reachedSupplies.add(item);
          check(nearbyLoot() === item, 'Pick up ' + item.type + ' on level ' + (upstairs ? 2 : 1));
        }
        visitClinic(aisle, side * 6.92, 'Leave medical counter');
        visitClinic(aisle, side * 3.34, 'Clear bed');
        visitClinic(x, side * 3.34, 'Turn to doorway');
        visitClinic(x, 0, 'Return to clinic hall');
      }
    }
    const approach = upstairs ? -4.4 : 4.4;
    visitClinic(-5.61, 0, 'West stair corridor');
    visitClinic(-5.61, approach, 'Approach landing');
    visitClinic(-8, approach, 'Enter landing');
    visitClinic(-8, -approach, 'Traverse hospital stairs');
    check(Math.abs(player.position.y - (upstairs ? clinicGround : clinicGround + clinicRise)) < .01, 'Correct hospital floor');
    visitClinic(-5.61, -approach, 'Leave landing');
    visitClinic(-5.61, 0, 'Return to hall');
  }
  check(reachedSupplies.size === wardLoot.length, 'Every hospital pickup is accessible');
  visitClinic(12, 0, 'Leave hospital');
  const px = precinct.x, pz = precinct.z;
  stand(px, 0, pz + 12);
  await updateModels(player.position);
  updateBlocks(player.position);
  const station = scene.getObjectByName('PD13');
  check(station?.children.length && !scene.getObjectByName('PS08') && !scene.getObjectByName('PD02'), 'Only PD13 on police lot');
  station.updateWorldMatrix(true, true);
  const ray = new THREE.Raycaster(new THREE.Vector3(px, 1.46, pz + 8), new THREE.Vector3(0, 0, -1), 0, 5);
  check(!ray.intersectObject(station, true).length, 'Clear PD13 entrance');
  walkTo(px, pz + 3, 'Enter PD13');
  check(insidePrecinct(player.position.x, player.position.z) && blocked(px + 7.84, pz, .35, .24), 'Solid precinct walls');
  check(blocked(px, pz + 1.18, .35, .24) && blocked(px + 5, pz - .84, .35, .24), 'PD13 desk and restricted bars');
  walkTo(px + 2, pz + 3, 'Walk around desk');
  walkTo(px + 2, pz - 2.1, 'Pass through PD13');
  walkTo(px + 5.45, pz - 2.1, 'Access restricted storage');
  walkTo(px + 2, pz - 2.1, 'Leave storage');
  walkTo(px + 2, pz + 3, 'Return to lobby');
  walkTo(px, pz + 3, 'Align with exit');
  walkTo(px, pz + 12, 'Leave PD13');
  for (const stop of stations) {
    const { x, z } = stop;
    const az = z + platformOffset;
    stand(x, .08, z + 6);
    walkTo(x, az, 'Descend ' + stop.code);
    showPlatform(player.position);
    check(player.position.y === platformY && stop.platform.getObjectByName('MT11') &&
      stations.filter(s => s.platform.visible).length === 1, 'One active MT11 at ' + stop.code);
    testUndergroundCamp(stop.code);
    for (const sign of [-1, 1]) {
      const north = sign < 0 ? 12 : 48;
      walkTo(x + 1, az - north, 'Follow platform');
      walkTo(x + sign * 6.3, az - north, 'Step onto track');
      check(player.position.y < platformY - 1, 'Below platform');
      walkTo(x + sign * 6.3, az - (sign < 0 ? 17 : 43), 'Approach track locker');
      check(nearbyLoot()?.mesh.position.y < platformY, 'Reach ' + stop.code + ' locker ' + sign);
      walkTo(x + sign * 6.3, az - north, 'Return to track stairs');
      walkTo(x + 1, az - north, 'Ascend track stairs');
      check(player.position.y === platformY, 'Back on platform');
      walkTo(x + 1, az - 6, 'Reach transfer');
      walkTo(x + sign * 1.65, az - 6, 'Choose destination');
      check(metroAction(player.position)?.other === stations.filter(s => s !== stop)[Number(sign > 0)], 'Direct transfer');
      const destination = metroAction(player.position).other;
      interact();
      check(player.position.x === destination.x && player.position.z === destination.z + platformOffset &&
        player.position.y === platformY && !blocked(player.position.x, player.position.z, .4, platformY), 'Arrive at ' + destination.code);
      stand(x + sign * 1.65, platformY, az - 6);
      walkTo(x + 1, az - 6, 'Return to aisle');
    }
    walkTo(x, az, 'Return to landing');
    walkTo(x, z + 6, 'Climb to street');
    check(!underground(player.position), 'Street level ' + stop.code);
  }
  for (const id of Object.keys(fieldTools)) {
    const source = chests.find(c => c.contents.includes(id));
    check(source && !source.built, id + ' available in loot');
    activeChest = source;
    transferItem(true, source.contents.indexOf(id));
    check(equipped === id && heldTools[id].visible && items[id].type === (id.startsWith('AX') ? 'axeType' : 'melee'), id + ' equips');
    transferItem(false, inventory.indexOf(id));
    check(!heldTools[id].visible && !equipped, id + ' put away');
    activeChest = null;
  }
  const forward = new THREE.Vector3(0, 0, -1);
  function strike() {
    meleeSwing = 0;
    for (let i = 0; i < 30 && meleeSwing !== null; i++) updateMelee(.04, forward);
    check(meleeSwing === null, 'Complete attack ' + equipped);
  }
  const tree = forest.trees.find(tree => tree.x > 650 && tree.z > 100 && tree.z < 300 &&
    !blocked(tree.x, tree.z + 1.3, .4, tree.y));
  stand(tree.x, tree.y, tree.z + 1.3);
  for (const id of ['AX01', 'AX03', 'AX05']) {
    receiveItem(id);
    strike();
  }
  check(tree.hits === 3 && wood === 153, 'All axe variants fell a tree');
  reset();
  stand(px + 2.3, .24, pz + 3);
  const dummy = { mesh: person(true), hp: 6 };
  dummy.mesh.position.copy(player.position).addScaledVector(forward, 1.5);
  zombies.push(dummy);
  for (const id of ['KN01', 'KN13']) {
    receiveItem(id);
    strike();
    check(player.userData.characterRig.name === (id === 'KN01' ? 'Stab' : 'Slash'), id + ' attack motion');
  }
  check(dummy.hp === 2, 'Blade damage once per swing');
  reset();
  const visitURL = location.href;
  for (const [code, [x, z]] of Object.entries(visits)) {
    history.replaceState(null, '', '?region=' + code);
    placePlayer();
    const p = player.position;
    check(p.x === x && p.z === z && Number.isFinite(p.y) && !blocked(x, z, .45) &&
      !creekDepth(x, z) && !atCliff(x, z), code + ' safe spawn');
    if (code.startsWith('WF')) {
      const cx = x - 6.5, cz = z - 12;
      check(!roads.some(route => route.points.some(([rx, rz]) =>
        Math.abs(rx - cx) < 115 && rz - cz > -240 && rz - cz < 280)), code + ' clear of roads');
      check(!mapBuildings.some(b => Math.abs(b.x - cx) < 115 && Math.abs(b.z - cz) < 280),
        code + ' clear of buildings');
      const stand = forest.treesNear(cx, cz, 64);
      check(stand.length > 65 && stand.every(tree => creekDepth(tree.x, tree.z) <= .015),
        code + ' wooded banks with a clear channel');
      check(blocked(cx, cz) && atCliff(cx, cz) && !canWalkAt(cx, cz, p.y), code + ' solid cliff');
      check(Math.abs(waterLevel(cx, cz - 10) - waterLevel(cx, cz + 10) - 6) < 1e-6, code + ' six metre drop');
      check([-10, 10].every(d => waterLevel(cx, cz + d) - elevation(cx, cz + d) > .5),
        code + ' water over both beds');
      for (let dz = -29; dz <= 29; dz++) {
        const previous = elevation(cx + 25, cz + dz - 1);
        check(canWalkAt(cx + 25, cz + dz, previous) && Math.abs(elevation(cx + 25, cz + dz) - previous) < .48,
          code + ' east trail ' + dz);
      }
      forest.updateCreek(1, p);
      const cascade = scene.getObjectByName(code);
      check(cascade?.visible && scene.getObjectByName(code + '-stream')?.visible, code + ' nearby details');
      forest.updateCreek(2, new THREE.Vector3(0, 0, 0));
      check(!cascade.visible && !scene.getObjectByName(code + '-stream').visible, code + ' distance culling');
    }
    if (code.startsWith('RD')) {
      const probe = new THREE.Raycaster(new THREE.Vector3(x, p.y + 2, z), new THREE.Vector3(0, -1, 0));
      const routes = scene.children.filter(node => node.material?.name === code);
      const hit = probe.intersectObjects(routes, false)[0];
      check(hit && hit.point.y >= p.y && hit.object.material.map.name === code, code + ' pavement at spawn');
    }
    if (code.startsWith('FR')) {
      const tree = forest.treesNear(x, z, 40).find(t => grove[t.species].root.name === code);
      check(tree && blocked(tree.x, tree.z, .35), code + ' solid trunk');
      check(!forest.cutTree(tree, p) && !forest.cutTree(tree, p) && forest.cutTree(tree, p), code + ' fell after three hits');
      forest.advanceFelling(3);
      check(!blocked(tree.x, tree.z, .35) && !forest.cutTree(tree, p), code + ' cleared once');
      forest.resetTrees();
      check(!tree.hits && blocked(tree.x, tree.z, .35), code + ' restores on reset');
    }
  }
  history.replaceState(null, '', visitURL);
  reset();
  check(worldLimit === 1800 && towns.length === 15, 'Expanded world boundary');
  let bridgeRuns = 0;
  for (const { points } of roads) {
    let wet = false;
    for (const [i, [x, z]] of points.entries()) {
      const depth = creekDepth(x, z);
      if (depth && !wet) bridgeRuns++;
      wet = depth > 0;
      if (depth <= .12) continue;
      const y = elevation(x, z);
      check(onBridge(x, z) && y > waterLevel(x, z) && !blocked(x, z, .4, y), 'Walkable bridge at ' + [x, z]);
      const [nx, nz] = points[i + 1];
      const cycle = { speed: 10, yaw: Math.atan2(x - nx, z - nz), root: new THREE.Group() };
      cycle.root.position.set(x, y, z);
      driveBicycle(cycle, { KeyW: true }, .05, blocked);
      check(cycle.speed > 0 && Math.abs(cycle.root.position.y - y) < .15, 'Bike crossing at ' + [x, z]);
    }
  }
  check(bridgeRuns === 10, 'River crossings ' + bridgeRuns);
  check(!mapBuildings.some(b => creekDepth(b.x, b.z) > .12), 'Dry building sites');
  for (const town of towns.filter(t => Math.abs(t.x) > 700)) {
    const stop = bicycles.find(b => b.root.position.distanceTo(new THREE.Vector3(town.x, 0, town.z)) < 10);
    check(stop && !blocked(town.x, town.z + 21, .4, 0), town.id + ' clear spawn and bicycle');
    check(mapBuildings.some(b => b.cellar && Math.hypot(b.x - town.x, b.z - town.z) < 50), town.id + ' cellar');
  }
  const farmLots = mapBuildings.filter(b => b.visit);
  check(farmLots.length === 9 + towns.length * 7 + ruinLots.length, 'All village and outlying lots use selected buildings');
  for (const home of farmLots) {
    const [x, z, heading] = home.visit;
    stand(x, 0, z, heading);
    const name = home.code + ' ' + home.x;
    walkTo(x-Math.sin(heading)*3.8, z, name+' entry');
    check(farmInside(player.position.x, z) === home, name+' inside');
    walkTo(x, z, name+' exit');
    if (home.code === 'F1' || home.code === 'F5') {
      const path = home.code === 'F1'
        ? [[-3.5, 2.25], [-3.5, -3.05], [0, -3.05]]
        : [[2, 1.88], [-3.88, 1.88], [-3.88, -.82], [-1, -.82]];
      stand(home.point(...path[0])[0], .12, home.point(...path[0])[1]);
      for (const step of path.slice(1)) walkTo(...home.point(...step), name+' ascend');
      check(player.position.y > 2.5, name+' upper floor');
      for (const step of path.reverse().slice(1)) walkTo(...home.point(...step), name+' descend');
      check(player.position.y < .2, name+' ground floor');
    }
  }
  for (const c of mapBuildings.filter(b => b.cellar && farmSteps(b.x, b.z))) {
    stand(c.x, 0, c.z+4);
    walkTo(c.x, c.z-6.5, 'Enter cellar');
    check(player.position.y < -4 && farmBasement(c.x, c.z-6.5, player.position.y), 'Reach cellar room');
    testUndergroundCamp('farm cellar');
    walkTo(c.x, c.z+4, 'Exit cellar');
    check(Math.abs(player.position.y)<.1, 'Back on street');
  }
  for (const type of Object.keys(items)) {
    const image = itemImage(type);
    await image.decode();
    check(image.naturalWidth > 0, 'Load image for ' + type);
  }
  for (const chest of chests) {
    const p = chest.group.position;
    const inside = (x, z, half) => Math.abs(p.x - x) < half && Math.abs(p.z - z) < half;
    check(inside(workshop.x, workshop.z, 3) || insidePrecinct(p.x, p.z) || farmBasement(p.x, p.z, p.y) || farmInside(p.x, p.z)?.code.startsWith('F') ||
      houses.some(h => h.layout === 'cottage' && inside(h.x, h.z, 4)) ||
      forestFarms.some(([x,z]) => inside(x,z,6)) ||
      ruinLots.some(([x, z]) => inside(x, z, 3)) ||
      [[-16, 222], [-21, 251], [-22, 323], [23, 375]].some(([x, z]) => inside(x, z, 3)),
      'Only approved sites contain generated chests at ' + p.toArray());
    let reachable = false;
    for (let i = 0; i < 16 && !reachable; i++) {
      const a = i * Math.PI / 8;
      for (const distance of [1.25, 1.68, 1.96]) {
        const x = p.x + Math.sin(a) * distance;
        const z = p.z + Math.cos(a) * distance;
        const y = walkingHeight(x, z, p.y);
        if (Math.abs(y - p.y) > .4 || blocked(x, z, .35, y)) continue;
        stand(x, y, z, a);
        if (interactionTarget().chest === chest) {
          reachable = true;
          break;
        }
      }
    }
    check(reachable, 'Reach chest at ' + p.toArray());
  }
  stand(-19.1, 0, 248.45, Math.PI);
  check(!blocked(-19.1, 248.45, .35, 0) && !nearbyChest(), 'Cabin wall blocks chest access');
  const rig = player.userData.characterRig;
  function clipIs(actor, name) {
    const current = actor.userData.characterRig;
    return current.name === name && current.active.getClip() === current.clips.get(name);
  }
  function checkStride(actor, speed, label) {
    const body = actor.userData.characterRig;
    const velocity = new THREE.Vector3(0, 0, -speed);
    const tick = dt => {
      updateCharacterModel(actor, dt, true, speed > 4, 1, false, 0, speed);
      if (!body.kind) poseMovement(actor, dt, speed, velocity, false, 0, 0);
    };
    for (let i = 0; i < 20; i++) tick(1 / 60);
    const dt = body.active.getClip().duration / body.active.timeScale / 60;
    const start = body.spine.quaternion.clone();
    const point = new THREE.Vector3();
    let low = Infinity, high = -Infinity, height = Infinity;
    for (let i = 0; i < 240; i++) {
      tick(dt);
      const foot = leg => actor.worldToLocal(leg.ankle.getWorldPosition(point)).z;
      const gap = foot(body.legs[0]) - foot(body.legs[1]);
      low = Math.min(low, gap);
      high = Math.max(high, gap);
      height = Math.min(height, actor.worldToLocal(body.head.getWorldPosition(point)).y);
    }
    check(low < -.35 && high > .35, label + ' alternates feet');
    check(height > 1 && body.spine.quaternion.angleTo(start) < .01, label + ' stable torso over four cycles');
  }
  for (const [speed, name] of [[1.2, 'Walk'], [3.45, 'Run'], [6.2, 'Sprint']]) {
    updateCharacterModel(player, .05, true, speed > 4, 1, false, 0, speed);
    check(clipIs(player, name), 'Selected gait ' + name);
    checkStride(player, speed, name);
  }
  check(rig.survivorId === 'priya' && rig.model.getObjectByName('Outfit_original') && rig.clips.size === 32,
    'Selected survivor, outfit and complete animation library');
  check(rig.clips.get('Run').name === 'Jog' && rig.clips.get('Sprint').duration < .7,
    'Distinct jog and sprint cycles');
  const quad = bicycles.find(bike => bike.quad);
  if (quad.loadFrame) {
    await quad.loadFrame();
    quad.loadFrame = null;
  }
  stand(marshSpawn.x, elevation(marshSpawn.x, marshSpawn.z), marshSpawn.z);
  check(nearbyBicycle() === quad && !quad.rider.visible, 'Empty Marshstalker near North City');
  interact();
  check(mounted?.bike === quad && !quad.rider.visible && clipIs(player, 'Drive'), 'Selected survivor drives Marshstalker');
  keys.KeyW = true;
  for (let i = 0; i < 10; i++) updateMountedBicycle(.05);
  clearKeys();
  check(quad.wheels.every(w => w.rotation.x > 0) && player.position.z < marshStop.z - 1, 'Drive both axles');
  dismountBicycle();
  check(mounted?.bike === quad, 'Prevent fast dismount');
  for (let i = 0; i < 16; i++) updateMountedBicycle(.05);
  dismountBicycle();
  check(!mounted && !quad.rider.visible && !quad.speed, 'Park and restore survivor');
  stand(-22.5, .04, 250.62);
  interact();
  check(clipIs(player, 'Pickup') && !inventory.length, 'Reach before pickup');
  for (let i = 0; i < 14 && playerAction; i++) advanceAction(.05);
  check(inventory.length === 1 && inventory[0] === 'food', 'Collect exactly once at hand contact');
  bag.restore();
  stand(31.4, .12, 11.93, -Math.PI / 2);
  jump();
  check(clipIs(player, 'Climb') && !airborne, 'Climb a low ledge');
  for (let i = 0; i < 15 && playerAction; i++) advanceAction(.05);
  check(Math.abs(player.position.y - .84) < .01 && !playerAction, 'Finish on top of ledge');
  const originalCount = chests.length;
  stand(31.4, .12, 11.93, -Math.PI / 2);
  const ruin = interactionTarget().chest;
  check(ruin?.contents.includes('axe'), 'Reach the ruined house chest');
  interact();
  check(clipIs(player, 'OpenChest') && !activeChest, 'Start opening before storage menu');
  advanceAction(.5);
  check(ruin.lid.rotation.x < 0 && ruin.lid.rotation.x > -1.35, 'Chest lid moves with hand');
  playerAction = null;
  activeChest = ruin;
  renderChest();
  const axe = document.querySelector('#chest-items img');
  check(axe?.src === itemImage('axe').src, 'Show weapon in chest');
  axe.click();
  check(equipped === 'axe' && inventory.length === 1, 'Withdraw and equip weapon');
  check(document.querySelector('#pack-items img')?.src === axe.src, 'Show withdrawn weapon in pack');
  inventoryPanel.open();
  check(document.querySelector('#inventory-slots img')?.src === axe.src, 'Show weapon in inventory');
  check(document.querySelector('#hand-slot img')?.src === axe.src, 'Show equipped weapon');
  closeChest();
  check(!ruin.contents.includes('axe'), 'Closing does not respawn supplies');
  stand(10.5, 0, 235.5, -Math.PI / 2);
  reject('storage');
  place('floor');
  const { chest } = place('storage');
  check(wood === 142 && !chest.contents.length, 'Empty storage costs six wood');
  reject('storage');
  reject('stairs');
  stand(11.9, 0, 235.5, -Math.PI / 2);
  check(nearbyChest() === chest, 'Reach player storage');
  activeChest = chest;
  transferItem(false, 0);
  check(!equipped && !inventory.length && chest.contents[0] === 'axe', 'Store and unequip');
  closeChest();
  check(!undoBuild() && wood === 142 && chests.includes(chest), 'Protect nonempty storage');
  activeChest = chest;
  for (let i = 0; i < 45; i++) bag.add('bat');
  check(transferItem(true, 0) === t('full') && chest.contents.length === 1, 'Full inventory leaves item in storage');
  chest.contents.push('smallPack');
  transferItem(true, 1);
  check(capacity() === 90 && inventory.length === 45, 'Wear a backpack from a chest');
  while (chest.contents.length < chestCapacity) chest.contents.push('water');
  check(transferItem(false, 0) === t('storageFull') && inventory.length === 45, 'Full chest leaves inventory intact');
  chest.contents.length = 1;
  transferItem(true, 0);
  closeChest();
  check(undoBuild() && wood === 148 && chests.length === originalCount, 'Undo empty chest and refund wood');
  reset();
  check(ruin.contents.includes('axe') && !inventory.length, 'New game restores supplies');
  for (const code of ['F1','F2','F3','F4','F5','G7','G8','U1','U2','U4','U5','U6','U8','U10']) {
    const [x,z,heading] = farmVisits[code];
    stand(x,0,z,heading);
    await updateModels(player.position);
    const model = scene.children.find(m => m.name === code && m.position.distanceTo(player.position) < 25);
    check(model, 'Stream ' + code);
    if (code.startsWith('F') || code === 'G8') {
      model.updateMatrixWorld(true);
      const ray = new THREE.Raycaster(new THREE.Vector3(x,1.48,z),
        new THREE.Vector3(-Math.sin(heading),0,-Math.cos(heading)),0,3.8);
      check(!ray.intersectObject(model,true).length, 'Clear visible entrance ' + code);
    }
  }
  const picks = await fetch('/catalog/selection.json').then(r => r.json());
  check(picks.length === 147 && new Set(picks).size === 147, 'Unique map selections');
  check(picks.includes('MT11') && picks.includes('PD13') && !picks.some(id => ['M1', 'M2', 'PS08', 'PD02'].includes(id)),
    'Use selected station designs only');
  check(lootItems.some(item => item.type === 'axe' && item.variant && item.mesh.position.y < -7), 'KIT2 on metro shelf');
  check(assets.largePack !== assets.expeditionPack, 'KIT16 and E3 use different models');
  check(new Set(shelters.map(h => h.style)).size === 3, 'All selected forest huts');
  stand(cityStart.front, .1, cityStart.z + 1);
  await updateModels(player.position);
  updateBlocks(player.position);
  check(cityDoors.every(door => door.sync), 'All Quayside doors have streamed visuals');
  check(mapBuildings.filter(b => b.code === 'ST5' || b.code === 'ST6').length === 6, 'Six high street storefronts');
  // The first ground-floor door sits one model unit from the left of each block.
  const stairScale = 1.24;
  const tower = mapBuildings.find(b => b.code === 'CT22');
  const ox = tower.entrance[0] - stairScale, oz = tower.entrance[1] - 2.6 - .04 * stairScale;
  const left = ox - 2.05 * stairScale, right = ox - .84 * stairScale;
  stand(left, .1, oz + .54);
  for (let storey = 1; storey <= 4; storey++) {
    walkTo(left, oz - 3.02 * stairScale, 'Climb apartment first flight');
    walkTo(right, oz - 3.02 * stairScale, 'Cross apartment landing');
    walkTo(right, oz + .54, 'Climb apartment second flight');
    check(Math.abs(player.position.y - (.1 + storey * 3 * stairScale)) < .05, 'Reach apartment balcony ' + storey);
    walkTo(left, oz + .54, 'Return to outside stair');
  }
  const facades = new Set(mapBuildings.filter(b => b.residence).map(b => b.code));
  const selected = picks.filter(code => code.startsWith('CT'));
  check(facades.size === selected.length && selected.every(code => facades.has(code)), 'Exact city frontage selection');
  check(mapBuildings.filter(b => b.residence).length === city.halfWidth * city.halfDepth / 256 - 12 && mapBuildings.includes(precinct), 'Residential blocks and precinct allocated');
  for (const block of mapBuildings.filter(b => b.residence)) {
    const [x, z] = block.entrance;
    stand(x, 0, z);
    walkTo(x, z - 1.6, 'Approach ' + block.code);
  }
  for (const door of cityDoors) {
    const { front, z, base } = door;
    const coords = [front, z, base].join(', ');
    check(blocked(front, z, .35, base), 'Closed city door ' + coords);
    setDoor(door, true);
    check(!blocked(front, z, .35, base), 'Open city door ' + coords);
    if (base < 1) {
      stand(front, base, z + .93);
      walkTo(front, z - .72, 'City doorway ' + coords);
    }
    setDoor(door, false);
  }
  for (const [i, a] of farmLots.entries()) {
    check(farmLots.slice(i + 1).every(b => Math.abs(a.x - b.x) >= (a.width + b.width) / 2 ||
      Math.abs(a.z - b.z) >= (a.depth + b.depth) / 2), 'No overlapping homes at ' + a.x + ', ' + a.z);
  }
  for (const [x,z] of forestFarms) {
    stand(x, 0, z + 5);
    await updateModels(player.position);
    check(scene.children.some(m => m.name === 'V7' && m.position.distanceTo(player.position) < 20), 'Stream remote V7');
    walkTo(x, z - 3, 'V7 porch and room');
    check(insideSites(x, z - 3) && blocked(x + 2, z) && blocked(x, z - 5.3), 'V7 solid walls');
    walkTo(x, z + 5, 'Leave V7');
  }
  population.push(...encounters);
  for (const stop of stations) {
    stand(stop.x, platformY, stop.z + platformOffset);
    await updateModels(player.position);
    updatePopulation();
    check(zombies.length >= 3 && zombies.every(({mesh}) => mesh.name === 'UNI2' &&
      undergroundRoots.has(mesh) && mesh.position.y < -7), 'Platform population ' + stop.code);
    stand(stop.x, 0, stop.z + 9);
    updatePopulation();
    check(zombies.every(({ mesh }) => !undergroundRoots.has(mesh)) &&
      zombies.filter(({ mesh }) => mesh.name === 'UNI2' && mesh.position.distanceTo(player.position) < 20).length >= 3,
      'Surface population ' + stop.code);
  }
  stand(hospital.x + 12, 0, hospital.z);
  updatePopulation();
  updatePopulation();
  const medics = zombies.filter(({ mesh }) => mesh.name === 'UNI3');
  check(medics.filter(({ mesh }) => insideSites(mesh.position.x, mesh.position.z)).length >= 2, 'Hospital corridor medics');
  check(medics.filter(({ mesh }) => !insideSites(mesh.position.x, mesh.position.z)).length >= 2, 'Hospital perimeter medics');
  check(zombies.length <= 23, 'City population limit');
  updatePopulation();
  updatePopulation();
  const doctors = zombies.filter(z => z.site.doctor !== undefined);
  check(new Set(doctors.map(z => z.mesh.userData.infectedId)).size === 3, 'Three hospital staff variants');
  check(doctors.some(z => z.mesh.position.y > 3), 'Upper ward guarded');
  for (const medic of [false, true]) {
    const actor = person(true, medic);
    check(clipIs(actor, 'Idle'), 'AN30 infected idle');
    updateCharacterModel(actor, .1, true);
    check(clipIs(actor, 'Walk'), 'AN28 infected walk');
    actor.userData.characterRig.kind = medic ? 'medic' : 'walker';
    checkStride(actor, 0, actor.userData.characterRig.kind);
    playCharacterClip(actor, 'Death', true);
    check(clipIs(actor, 'Death'), 'AN13 infected death');
    removeZombieMesh(actor);
  }
  reset();
  updateCharacterModel(player, .2, false, false, 1, false, 0, 0, true);
  check(clipIs(player, 'Recover'), 'Breathe hard at rest when exhausted');
  bitePlayer();
  check(clipIs(player, 'Hit') && health === MAX_HEALTH - BITE_DAMAGE, 'Flinch after one bite');
  for (const [type, name] of [['water', 'Drink'], ['apple', 'Eat'], ['bandage', 'Bandage']]) {
    vitals.hunger = vitals.thirst = 20;
    bag.add(type);
    inventoryPanel.open();
    document.querySelector('#inventory-slots button').click();
    document.querySelector('#use-item').click();
    check(pendingSupply === type && !inventory.length, 'Use ' + type + ' once');
    animateSupply();
    check(clipIs(player, name), 'Play ' + name);
    const { duration, supply } = playerAction;
    advanceAction(duration / 2);
    check(supply.visible && supply.parent === player && Number.isFinite(supply.position.x), name + ' prop');
    advanceAction(duration / 2);
    check(!playerAction && !supply.parent, name + ' releases prop');
  }
  playCharacterClip(player, 'Jump', true);
  updateCharacterModel(player, .4, false, false, 1, true);
  updateCharacterModel(player, .1, false, false, 1, true);
  check(clipIs(player, 'Fall'), 'Transition to fall at apex');
  updateCharacterModel(player, .05, false, false, 1, false, .24);
  check(clipIs(player, 'Land'), 'Land during active fall');
  updateCharacterModel(player, .3, false);
  updateCharacterModel(player, .2, false);
  check(clipIs(player, 'Idle'), 'Return to idle after landing');
  check(looks.size === 10, 'All ten infected variants spawn');
  check(characterKit.infected.length === 10, 'Complete infected kit');
  for (const template of characterKit.infected) {
    const actor = person(true, false, template);
    const rig = actor.userData.characterRig;
    const id = template.profile.id;
    check(!rig.head.children.some(child => child.isMesh), id + ' uncovered face');
    for (const name of ['Idle', 'Walk', 'Idle_Attack', 'Hit', 'Death']) {
      playCharacterClip(actor, name, !['Walk', 'Idle'].includes(name));
      sampleCharacterPose(rig, .16);
      const base = characterKit[template.profile.base].animations.find(clip => clip.name === name);
      const head = clip => clip.tracks.find(track => track.name === 'Head.quaternion');
      check(head(rig.active.getClip()).values !== head(base).values, id + ' layered ' + name);
      check(rig.name === name && rig.active.isRunning() &&
        Number.isFinite(rig.head.getWorldPosition(new THREE.Vector3()).y), id + ' ' + name);
    }
    updateInfectedDetail(actor, 25 ** 2);
    check(rig.detail.surfaces.every(node => !node.castShadow), id + ' distant shadows');
    updateInfectedDetail(actor, 0);
    check(rig.detail.surfaces.every(node => node.castShadow), id + ' close shadows');
    removeZombieMesh(actor);
  }
  return results;
}

const server = await createServer({ cacheDir: 'node_modules/.vite-build-test', server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  const executablePath = process.env.BROWSER_PATH;
  browser = await chromium.launch(executablePath ? { executablePath } :
    { channel: process.platform === 'win32' ? 'msedge' : 'chrome' });
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /WebGL|Shader Error|GL_INVALID/.test(message.text())) errors.push(message.text());
  });
  page.on('response', response => {
    if (response.url().includes('/assets/regions/') && !response.ok()) errors.push(response.url());
  });
  await page.route('**/main.js*', async route => {
    const response = await route.fetch();
    const body = await response.text() +
      '\nwindow.inputReady = () => playing && !openMenu; window.rotation = () => buildRotation; window.locationXYZ = () => player.position.toArray(); window.testBite = () => { bitePlayer(); return health; };\nwindow.scenario = ' +
      scenario.toString() +
      '\nwindow.packFixture = () => { ["smallPack","axe","water","water","salvage"].forEach(receiveItem); vitals.thirst = 30; };' +
      '\nwindow.actionFinished = () => !playerAction; window.packState = () => ({ inventory, equipped, thirst: vitals.thirst, layout: snapshot().player.bagLayout });';
    await route.fulfill({ response, body });
  });
  await page.addInitScript(() => localStorage.setItem('son-nobet-language', 'tr'));
  const seed = process.env.WORLD_SEED || '827';
  await page.goto(server.resolvedUrls.local[0] + '?creek&build&seed=' + encodeURIComponent(seed));
  await page.waitForFunction(() => window.scenario);
  await page.click('#world-options summary');
  assert.equal(await page.innerText('#world-seed'), seed);
  assert.notEqual(new URL(await page.getAttribute('#new-world', 'href')).searchParams.get('seed'), seed);
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await page.locator('[data-language]').count(), 0);
  assert.equal(await page.locator('#undo-build span').textContent(), 'Undo');
  await page.click('#choose');
  assert.equal(await page.locator('#portraits button').count(), 10);
  await page.click('#portraits [data-id=priya]');
  await page.fill('#nickname', 'Rowan');
  await page.click('#colors [title=Forest]');
  await page.click('#spawn');
  await page.waitForFunction(() => window.inputReady());
  assert.equal(await page.textContent('#survivor-tag'), 'Rowan');
  await page.keyboard.press('i');
  assert.equal(await page.textContent('#slot-count'), '0 / 45');
  assert.equal(await page.locator('#inventory-slots button').count(), 45);
  assert.equal(await page.textContent('#doll-name'), 'Rowan');
  await page.keyboard.press('i');
  await page.waitForFunction(() => window.inputReady());
  await page.keyboard.press('b');
  const menu = page.locator('#build-options button');
  assert.equal(await menu.count(), 11);
  await menu.nth(6).click();
  await page.waitForFunction(() => window.inputReady());
  const selected = page.locator('#build-shortcuts .selected');
  assert.match(await page.locator('#build-caption').textContent(), /Floor.*Undo/);
  for (const key of '1234568907') {
    await page.keyboard.press('Digit' + key);
    assert.equal(await selected.textContent(), key);
  }
  await page.mouse.down();
  await page.mouse.up();
  assert.equal(await page.locator('#wood-count').textContent(), '148');
  await page.keyboard.press('z');
  assert.equal(await page.locator('#wood-count').textContent(), '150');
  await page.keyboard.press('r');
  assert.equal(await page.evaluate(() => window.rotation()), 1);
  await page.mouse.down();
  await page.mouse.up();
  await page.keyboard.press('b');
  await page.locator('#undo-build').click();
  assert.equal(await page.locator('#wood-count').textContent(), '150');
  assert(await page.locator('#undo-build').isDisabled());
  await menu.nth(0).click();
  await page.waitForFunction(() => window.inputReady());
  await page.keyboard.press('x');
  assert.equal(await page.locator('#build-strip').isVisible(), false);
  const results = await page.evaluate(() => window.scenario());
  await page.evaluate(() => window.packFixture());
  await page.keyboard.press('i');
  const slots = page.locator('#inventory-slots button');
  const pages = page.locator('#bag-pages button');
  assert.equal(await page.textContent('#slot-count'), '3 / 90');
  assert.equal(await slots.nth(1).textContent(), '2');
  await slots.nth(0).click({ button: 'right' });
  assert.equal((await page.evaluate(() => window.packState())).equipped, null);
  await slots.nth(0).dragTo(page.locator('#hand-slot'));
  assert.equal((await page.evaluate(() => window.packState())).equipped, 'axe');
  await slots.nth(1).dragTo(slots.nth(44));
  await slots.nth(44).dragTo(page.locator('[data-quick="0"]'));
  await slots.nth(44).dragTo(pages.nth(1));
  assert.equal(await slots.nth(0).textContent(), '2');
  assert.ok(await pages.nth(2).isDisabled());
  await pages.nth(2).hover();
  assert.match(await page.textContent('#item-tip'), /large backpack/);
  const { layout } = await page.evaluate(() => window.packState());
  assert.deepEqual(layout.positions, [0,45,45,2]);
  assert.deepEqual(layout.shortcuts, ['water',null]);
  await page.keyboard.press('i');
  await page.waitForFunction(() => window.inputReady());
  await page.keyboard.press('5');
  const afterDrink = await page.evaluate(() => window.packState());
  assert.deepEqual(afterDrink.inventory, ['axe','water','salvage']);
  assert.ok(afterDrink.thirst > 80);
  assert.equal(await page.textContent('#quick-supplies'), '5×1');
  await page.waitForFunction(() => window.actionFinished());
  assert.deepEqual(errors, []);
  await page.keyboard.press('m');
  const worldMap = page.locator('#world-map');
  await worldMap.waitFor({ state: 'visible' });
  const rect = await worldMap.boundingBox();
  assert.ok(rect.height > page.viewportSize().height * .8);
  const zoom = page.locator('#map-zoom');
  const centre = () => worldMap.evaluate(canvas => canvas.getContext('2d').getImageData(400, 400, 160, 160)
    .data.reduce((hash, c) => (hash * 31 + c) | 0, 0));
  const startX = rect.x + rect.width * .65, startY = rect.y + rect.height * .4;
  await page.mouse.move(startX, startY);
  await page.mouse.wheel(0, -360);
  await page.waitForFunction(() => document.querySelector('#map-zoom').value !== '100%');
  const beforeDrag = await centre();
  await page.mouse.down();
  await page.mouse.move(startX - 90, startY + 40, { steps: 4 });
  await page.mouse.up();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.notEqual(await centre(), beforeDrag);
  await page.click('#map-locate');
  await page.waitForFunction(() => document.querySelector('#map-zoom').value === '400%');
  await page.click('#map-reset');
  await page.waitForFunction(() => document.querySelector('#map-zoom').value === '100%');
  await page.click('#map-in');
  await page.waitForFunction(() => document.querySelector('#map-zoom').value === '200%');
  await worldMap.hover();
  await page.mouse.wheel(0, 180);
  await page.waitForFunction(() => document.querySelector('#map-zoom').value !== '200%');
  assert.ok(parseInt(await zoom.innerText()) < 200);
  await page.keyboard.press('m');
  await page.waitForFunction(() => window.inputReady());
  assert.deepEqual(errors, []);
  await page.keyboard.press('F2');
  await page.locator('#dev-panel').waitFor();
  const origin = await page.evaluate(() => window.locationXYZ());
  await page.click('#map-in');
  await page.waitForFunction(() => document.querySelector('#map-zoom').value === '200%');
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  assert.ok(Math.abs(Number(await page.inputValue('#dev-x'))) < 5);
  assert.ok(Math.abs(Number(await page.inputValue('#dev-z'))) < 5);
  await page.fill('#dev-x', '1900');
  await page.click('#dev-go');
  assert.equal(await page.locator('#dev-panel').isVisible(), true);
  const woodBefore = Number(await page.innerText('#wood-count'));
  await page.click('#dev-wood');
  assert.equal(Number(await page.innerText('#wood-count')), woodBefore + 50);
  await page.click('#dev-heal');
  await page.check('#dev-safe');
  const protectedHealth = await page.evaluate(() => window.testBite());
  await page.uncheck('#dev-safe');
  assert.ok(await page.evaluate(() => window.testBite()) < protectedHealth);
  await page.click('#dev-heal');
  await page.selectOption('#dev-place', 'Waterfall WF01');
  await page.click('#dev-go');
  await page.waitForFunction(() => window.inputReady());
  const [tx, , tz] = await page.evaluate(() => window.locationXYZ());
  assert.ok(Math.hypot(tx - riverPlan(seed).cliffs[0] - 6.5, tz + 588) < .1);
  await page.keyboard.press('F2');
  await page.click('#dev-back');
  await page.waitForFunction(() => window.inputReady());
  const [rx, , rz] = await page.evaluate(() => window.locationXYZ());
  assert.ok(Math.hypot(rx - origin[0], rz - origin[2]) < 12.1);
  assert.deepEqual(errors, []);
  await page.goto(new URL('/secim.html?collection=world', page.url()).href);
  await page.locator('#PS01').waitFor();
  const previews = page.locator('#gallery img');
  assert.equal(await previews.count(), 101);
  await previews.evaluateAll(images => Promise.all(images.map(image => {
    image.loading = 'eager';
    return image.decode();
  })));
  assert.equal(await page.locator('#gallery article.selected').count(), 13);
  for (const id of ['PS02', 'KN01', 'AX01', 'SO01']) await page.locator('#' + id + ' .pick').click();
  await page.reload();
  await page.locator('#view').click();
  assert.equal(await page.locator('#gallery article').count(), 13);
  await page.locator('#SO01 .cover').click();
  assert.match(await page.locator('#content').innerText(), /Poly Haven.*CC0/);
  assert.deepEqual(errors, []);
  await page.keyboard.press('Escape');
  await page.locator('#buildings-link').click();
  await page.locator('#CT07').waitFor();
  const cards = page.locator('#gallery article');
  assert.equal(await cards.count(), 64);
  assert.equal(await page.locator('#gallery a[href^="./?"]').count(), 64);
  await page.selectOption('#interaction', 'photo');
  await page.reload();
  await page.locator('#CT07').waitFor();
  assert.equal(await cards.count(), 26);
  await page.click('#CT07 .cover');
  assert.equal(await page.locator('.thumbs img').count(), 2);
  await page.click('#close');
  for (const [type, count] of [['unity', 12], ['glb', 20], ['real', 10], ['archive', 11], ['live', 64]]) {
    await page.goto(new URL('/binalar.html?view=' + type, page.url()).href);
    await cards.first().waitFor();
    assert.equal(await cards.count(), count);
    await page.locator('#gallery img').evaluateAll(images => Promise.all(images.map(img => {
      img.loading = 'eager';
      return img.decode();
    })));
  }
  await page.fill('#query', 'UNI5');
  assert.equal(await cards.count(), 1);
  await page.click('#categories button:nth-child(4)');
  await page.click('#ID01 .pick');
  await page.reload();
  await page.click('#view');
  assert.equal(await cards.count(), 3);
  assert.equal(await page.locator('#heading').innerText(), 'My picks');
  assert.deepEqual(errors, []);
  await page.goto(new URL('/binalar.html?view=real&lang=en', page.url()).href);
  assert.equal(await page.locator('#RW01 .meta a').getAttribute('href'), './?site=RW01');
  await page.click('#RW01 .cover');
  const workshop = await page.locator('#content a[href*="workshop"]').getAttribute('href');
  await page.goto(new URL(workshop, page.url()).href);
  for (const id of ['Door', 'Lid']) {
    const button = page.locator('#' + id);
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'), 'false');
  }
  await page.click('#outside');
  await page.click('#inside');
  assert.deepEqual(errors, []);
  await page.goto(new URL('/?roster=DOC01', page.url()).href);
  await page.locator('nav button').first().waitFor();
  assert.equal(await page.locator('nav button').count(), 3);
  for (const name of ['Ward physician', 'Surgeon', 'Emergency doctor']) {
    assert.equal(await page.innerText('h1'), name);
    for (const action of await page.locator('footer button').all()) await action.click();
    await page.keyboard.press('ArrowRight');
  }
  assert.deepEqual(errors, []);
  await page.goto(new URL('/?roster=INF10', page.url()).href);
  await page.locator('nav button').first().waitFor();
  assert.equal(await page.locator('nav button').count(), 10);
  assert.equal(await page.locator('h1').innerText(), 'The Plague Doctor');
  await page.click('#focus');
  for (const button of await page.locator('footer button').all()) {
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
  }
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('h1').innerText(), 'The Miner');
  assert.deepEqual(errors, []);
  await page.goto(new URL('/?survivor=Drink', page.url()).href);
  await page.locator('nav button').first().waitFor();
  assert.equal(await page.locator('nav button').count(), 21);
  assert.equal(await page.locator('h1').innerText(), 'Drink');
  await page.click('#pause');
  await page.locator('input').fill('500');
  assert.match(await page.locator('output').innerText(), /0\.80/);
  await page.click('#rate');
  await page.click('#focus');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('h1').innerText(), 'Eat');
  for (const gait of ['Walk', 'Run']) {
    await page.locator('nav button').filter({ hasText: gait }).first().click();
    assert.equal(await page.innerText('h1'), gait);
  }
  assert.deepEqual(errors, []);
  await page.goto(new URL('/?designs=WA', page.url()).href);
  const tabs = page.locator('nav button');
  const variants = page.locator('#variants button');
  await variants.first().waitFor();
  for (let group = 0; group < 4; group++) {
    await tabs.nth(group).click();
    assert.equal(await variants.count(), 3);
    await variants.nth(group % 3).click();
  }
  await variants.nth(2).click();
  assert.equal(await page.locator('#visit').getAttribute('href'), './?region=RD03');
  await page.click('#wide');
  assert.equal(await page.locator('h1').innerText(), 'River valley');
  await page.reload();
  await variants.first().waitFor();
  assert.equal(await page.locator('#codes').inputValue(), 'WA01 + FR02 + SO03 + RD01 + RD03');
  await variants.nth(0).click();
  assert.equal(await page.locator('#codes').inputValue(), 'WA01 + FR02 + SO03 + RD03');
  assert.deepEqual(errors, []);
  await tabs.nth(4).click();
  assert.equal(await variants.count(), 3);
  assert.equal(await page.locator('#visit').getAttribute('href'), './?region=WF01');
  for (let i = 0; i < 3; i++) {
    await variants.nth(i).click();
    assert.ok(page.url().endsWith('?designs=WF0' + (i + 1)));
    assert.equal(await page.locator('#visit').getAttribute('href'), './?region=WF0' + (i + 1));
    assert.equal(await variants.nth(i).getAttribute('aria-pressed'), 'true');
  }
  await page.click('#wide');
  await page.reload();
  await variants.first().waitFor();
  assert.equal(await page.locator('h1').innerText(), 'Basalt twins');
  assert.match(await page.locator('#codes').inputValue(), /WF01 \+ WF02 \+ WF03$/);
  await tabs.first().click();
  assert.equal(await page.locator('#visit').getAttribute('href'), './?region=WA01');
  assert.deepEqual(errors, []);
  console.log(results.length + ' world and building checks passed');
} finally {
  await browser?.close();
  await server.close();
}
