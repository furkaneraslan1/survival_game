import { districtLayout, rooftop, shuffled } from './generation.mjs';
import * as THREE from 'three';
import { streamModel } from './streaming.js';
import { city } from './landscape.js';
import districtUrl from './assets/quayside.glb?url';

import { designs } from './city-plans.mjs';
const scale = 1.24;
const ground = .1;
const floorHeight = 3 * scale;
const keyAt = (x, z) => Math.floor((x - city.x) / city.block) * 100 + Math.floor((z - city.z) / city.block);

export async function loadResidences(parent, { solidBounds, addCollider, mapBuildings, placeLoot, assets, batchVillageParts, multiDraw }) {
  // Keep a collision leaf even when the detailed city pack is unloaded.
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(.98, 2.13, .1).translate(.49, 1.065, 0));
  let showcase;
  const doors = [], buildings = [], cells = new Map();
  const goods = shuffled(['water', 'bandage', 'bread', 'salvage', 'soda', 'smallPack', 'apple', 'knife',
    'milk', 'medkit', 'axe', 'chocolate', 'largePack'], 'city-goods');
  function add(x, z, id, lot) {
    const plan = designs[id];
    const { span, depth, units = 1, levels = 1, partition, passages, dividers } = plan;
    const width = span * units;
    const origin = x - (width - (levels > 1 ? 2.75 : 0)) * scale / 2;
    const front = z + (depth / 2 - .65) * scale;
    const room = new THREE.Group();
    parent.add(room);
    const shades = [0xffffff, 0xe2ecff, 0xd3ebe3, 0xffd5b3, 0xc2d2e0, 0xe6e3cc];
    const tint = new THREE.Color(shades[(buildings.length * 7 + id) % shades.length]);
    const demo = x === districtLayout.demo.x && z === districtLayout.demo.z;
    const block = { x, z, lot, plan, room, levels, origin, front, width, depth, tint,
      transform: new THREE.Matrix4().makeScale(scale, scale, scale).setPosition(origin, ground, front) };
    cells.set(keyAt(x, z), block);
    buildings.push(block);
    const marker = { x, z, width: scale * (width + (levels > 1 ? 2.75 : 0)), depth: scale * (depth + 1.5),
      enterable: true, residence: true, code: 'CT' + String(lot).padStart(2, '0') };
    mapBuildings.push(marker);
    function solid(left, right, back, near, base, height) {
      solidBounds(origin + (left + right) * scale / 2, base + height / 2, front + (back + near) * scale / 2,
        (right - left) * scale, height, (near - back) * scale);
    }
    function furnish(name, px, y, pz, w, h, d) {
      const obj = assets[name].clone();
      obj.position.set(origin + px * scale, y, front + pz * scale);
      obj.scale.set(w, h, d);
      room.add(obj);
      addCollider(obj);
      return obj.position;
    }
    for (let level = 0; level < levels; level++) {
      const base = ground + level * floorHeight;
      solid(0, width, -depth, .2 - depth, base, floorHeight);
      solid(0, width, -depth, 0, base + floorHeight - .17, .17);
      for (let unit = 0; unit < units; unit++) {
        const u = unit * span, entryX = u + (plan.entry ?? 1);
        solid(u, entryX - .52, -.2, .04, base, floorHeight);
        solid(entryX + .52, u + span, -.2, .04, base, floorHeight);
        solid(entryX - .52, entryX + .52, -.2, .04, base + 2.2 * scale, .8 * scale);
        solid(u, u + (unit ? .06 : .2), -depth, 0, base, floorHeight);
        if (unit === units - 1) solid(width - .2, width, -depth, 0, base, floorHeight);
        if (plan.name === 'BoardingHouse') {
          for (const side of [4, 6]) {
            let start = 0;
            for (const gap of side === 4 ? [1.11, 4.51] : [1.11, 4.51, 8.06]) {
              solid(side - .06, side + .06, .46 - gap, -start, base, floorHeight);
              start = gap + .46;
            }
            solid(side - .06, side + .06, -depth, -start, base, floorHeight);
            for (const split of side === 4 ? [3.6] : [3.6, 7]) {
              solid(side === 4 ? 0 : 6, side === 4 ? 4 : 10, -split - .06, .06 - split, base, floorHeight);
            }
          }
          for (const [px, pz] of [[1,-1.5], [1,-5], [9,-5], [9,-8.5]]) {
            furnish('bedDouble', px, base, pz, 1.5, .72, 2.2);
          }
        } else {
          let start = 0;
          for (const passage of passages) {
            solid(u + start, u + passage - .46, -partition - .06, -partition + .06, base, floorHeight);
            start = passage + .46;
          }
          solid(u + start, u + span, -partition - .06, -partition + .06, base, floorHeight);
          for (const dx of dividers) solid(u + dx - .06, u + dx + .06, -depth, -partition, base, floorHeight);
        }

        const hinge = new THREE.Group();
        hinge.position.set(origin + (entryX - .494) * scale, base + .045 * scale, front + .04 * scale);
        hinge.scale.setScalar(scale);
        const door = leaf.clone();
        hinge.add(door);
        const entry = { front: origin + entryX * scale, z: hinge.position.z,
          base, door, hinge, open: false, swing: 1, native: true, doorBounds: addCollider(door) };
        doors.push(entry);
        if (!unit && !level) marker.entrance = [entry.front, entry.z + 2.6];
        if (demo && unit === 0 && level === 0) showcase = entry;
        const at = furnish('table', u + span - 1.08, base, -1.72, 1.48, .88, .84);
        const index = (buildings.length * 5 + unit * 3 + level * 4) % goods.length;
        placeLoot(demo && unit === 0 && level < 2 ? (level ? 'largePack' : 'smallPack') : goods[index], at.x, at.z, base + .89);
        if (partition && span >= 6) furnish('loungeSofa', u + span - 1.75, base, -partition + 1, 2.43, .98, .92);
        if (depth - partition >= 2.7) furnish('bedDouble', u + .98, base, -depth + 1.43, 1.54, .72, 2.25);
      }
      if (levels > 1) {
        // Outer balcony rail, stairwell edges and the rail between the two flights.
        if (level) solid(-2.75, width + .2, 1.37, 1.48, base, 1.25);
        if (level < levels - 1) {
          solid(-2.75, -2.61, -4, -.2, base, floorHeight);
          solid(-2.75, -.22, -4, -3.82, base, floorHeight);
          solid(-1.54, -1.41, -2.44, -.2, base, floorHeight);
        }
      }
    }
    if (plan.name === 'PorchBungalow') {
      for (const post of [.17, width - .17]) solid(post - .08, post + .08, 1.25, 1.4, ground, 3);
    }
    batchVillageParts(room);
  }

  function floorAt(x, z, previous) {
    const b = cells.get(keyAt(x, z));
    if (!b) return null;
    const px = (x - b.origin) / scale, pz = (z - b.front) / scale;
    const level = Math.round((previous - ground) / floorHeight);
    if (px >= 0 && px <= b.width && pz >= -b.depth && pz <= 0) return ground + level * floorHeight;
    if (b.levels === 1) return null;
    if (pz >= -.2 && pz <= 1.5 && px >= -2.75 && px <= b.width + .2) return ground + level * floorHeight;
    if (px < -2.75 || px > -.2 || pz < -4 || pz > -.2) return null;
    const progress = Math.min(1, (-pz - .2) / 2.24);
    const half = px < -1.475 ? progress / 2 : 1 - progress / 2;
    const flight = Math.round((previous - ground) / floorHeight - half);
    if (flight < 0 || flight >= b.levels - 1) return previous < .5 ? 0 : null;
    return ground + (flight + half) * floorHeight;
  }

  // All buildings, their lower-detail variants and the doors share a single
  // texture. Batch by geometry on browsers without multi-draw and for export.
  function finish() {
    let update;
    const layer = new THREE.Group();
    parent.add(layer);
    const fittings = buildings.filter(b => b.levels > 1).flatMap(b =>
      rooftop(b.lot, b.width * scale, b.depth * scale).map(part => ({ b, part })));
    const roofs = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ roughness: .84 }), fittings.length);
    roofs.visible = false;
    parent.add(roofs);
    fittings.forEach(({ b, part: p }, i) => {
      roofs.setMatrixAt(i, new THREE.Matrix4().makeScale(p.w, p.h, p.d).setPosition(
        b.origin + b.width * scale / 2 + p.x, ground + b.levels * floorHeight + p.y, b.front - b.depth * scale / 2 + p.z));
      roofs.setColorAt(i, new THREE.Color(p.color));
    });
    roofs.computeBoundingSphere();
    const roofMatrices = roofs.instanceMatrix.array.slice(), roofColors = roofs.instanceColor?.array.slice();
    streamModel(districtUrl, city.x, city.z, 155, scene => {
      update = populate(scene, layer, roofs, fittings, roofMatrices, roofColors);
      return () => {
        roofs.visible = false;
        update = null;
        for (const door of doors) delete door.sync;
        for (const child of layer.children) child.dispose();
        layer.clear();
      };
    }, city.halfWidth, city.halfDepth);
    return position => update?.(position);
  }

  function populate(scene, layer, roofs, fittings, roofMatrices, roofColors) {
    scene.updateMatrixWorld();
    const template = name => scene.getObjectByName(name).getObjectByProperty('isMesh', true);
    const leaf = template('EntryLeaf');
    const groups = [];
    for (const plan of designs) {
      const lots = buildings.filter(b => b.plan === plan);
      if (!lots.length) continue;
      for (const far of [false, true]) {
        const source = template(plan.name + (far ? 'Far' : ''));
        groups.push({ source, far, entries: lots.map(b => ({ b, matrix: b.transform.clone().multiply(source.matrixWorld) })) });
      }
    }
    // Share a single GPU geometry for every repetition of the same street frontage.
    const facades = new Map();
    for (const b of buildings) {
      if (!facades.has(b.lot)) {
        const group = { source: template('Exterior' + b.lot), far: null, entries: [] };
        facades.set(b.lot, group);
        groups.push(group);
      }
      const { source, entries } = facades.get(b.lot);
      entries.push({ b, matrix: b.transform.clone().multiply(source.matrixWorld) });
    }
    groups.push({ source: leaf, entries: doors.map(entry => ({ door: entry, matrix: entry.hinge.matrixWorld.clone().multiply(leaf.matrixWorld) })) });
    let batch;
    if (multiDraw) {
      const vertices = groups.reduce((n, g) => n + g.source.geometry.attributes.position.count, 0);
      const indices = groups.reduce((n, g) => n + g.source.geometry.index.count, 0);
      batch = new THREE.BatchedMesh(doors.length + buildings.length * 3, vertices, indices, leaf.material);
      batch.castShadow = batch.receiveShadow = true;
      layer.add(batch);
    }
    for (const group of groups) {
      const { source, entries } = group;
      const mesh = batch || new THREE.InstancedMesh(source.geometry, source.material, entries.length);
      const geometryId = batch?.addGeometry(source.geometry);
      if (!batch) {
        mesh.receiveShadow = true;
        mesh.castShadow = group.far !== true && group.far !== undefined;
        layer.add(mesh);
        group.mesh = mesh;
      }
      entries.forEach((entry, i) => {
        const id = batch ? batch.addInstance(geometryId) : i;
        entry.id = id;
        mesh.setMatrixAt(id, entry.matrix);
        if (entry.b) mesh.setColorAt(id, entry.b.tint);
        if (entry.door) entry.door.sync = () => {
          entry.matrix.multiplyMatrices(entry.door.hinge.matrixWorld, leaf.matrixWorld);
          mesh.setMatrixAt(id, entry.matrix);
          if (!batch) mesh.instanceMatrix.needsUpdate = true;
        };
      });
      if (!batch) {
        mesh.computeBoundingSphere();
        mesh.boundingSphere.radius += 2;
      }
    }
    const last = new THREE.Vector3(Infinity, 0, 0);
    return position => {
      if (last.distanceToSquared(position) < 9) return;
      last.copy(position);
      for (const b of buildings) {
        const dist = (b.x - position.x) ** 2 + (b.z - position.z) ** 2;
        b.room.visible = dist < 32 ** 2;
        b.visible = dist < 185 ** 2;
        b.far = dist > 43 ** 2;
      }
      roofs.count = 0;
      for (let i = 0; i < fittings.length; i++) {
        if (!fittings[i].b.visible) continue;
        const dst = roofs.count++;
        roofs.instanceMatrix.array.set(roofMatrices.subarray(i * 16, i * 16 + 16), dst * 16);
        roofs.instanceColor.array.set(roofColors.subarray(i * 3, i * 3 + 3), dst * 3);
      }
      roofs.visible = roofs.count > 0;
      if (roofs.visible) roofs.instanceMatrix.needsUpdate = roofs.instanceColor.needsUpdate = true;
      for (const { mesh, far, entries } of groups) {
        if (far === undefined) {
          if (batch) for (const { id, door } of entries) {
            batch.setVisibleAt(id, (door.front - position.x) ** 2 + (door.z - position.z) ** 2 < 92 ** 2);
          }
          continue;
        }
        if (batch) {
          for (const { b, id } of entries) batch.setVisibleAt(id, b.visible && (far === null || b.far === far));
        } else {
          mesh.count = 0;
          for (const { b, matrix } of entries) if (b.visible && (far === null || b.far === far)) {
            mesh.setColorAt(mesh.count, b.tint);
            mesh.setMatrixAt(mesh.count++, matrix);
          }
          mesh.visible = mesh.count > 0;
          mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
        }
      }
    };
  }
  return { add, finish, doors, floorAt, get showcase() { return showcase; } };
}
