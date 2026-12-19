import * as THREE from 'three';
import { batchVillageParts, villageSurface } from './village-models.js';
import { city } from './landscape.js';

export const block17 = { x: city.x - city.block / 2, z: city.z + city.block * 2.5 };

function numberPlate() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#153735';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = ctx.fillStyle = '#e8dab7';
  ctx.lineWidth = 4;
  ctx.strokeRect(7, 7, 498, 114);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Arial';
  ctx.fillText('K U Z E Y   17', 256, 87);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map });
}

export function addApartment(scene, { assets, textures, box, solidBounds, addCollider, placeLoot,
  mapBuildings, floorboards, furnitureWood, storey }) {
  const { x, z } = block17;
  const shell = new THREE.Group(), decor = new THREE.Group();
  shell.name = 'Kuzey 17';
  scene.add(shell, decor);
  const brick = villageSurface(textures, 'brick_wall_02', 1);
  const plaster = villageSurface(textures, 'damaged_plaster', 1);
  const paint = plaster.clone();
  paint.color.setHex(0x598580);
  const iron = new THREE.MeshStandardMaterial({ color: 0x253334, metalness: .48, roughness: .5 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xb2a999 });
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffe4ac });
  const glass = new THREE.MeshStandardMaterial({ color: 0x73969a, transparent: true,
    opacity: .38, roughness: .26, depthWrite: false });
  function part(px, y, pz, w, h, d, mat, parent = shell) {
    const mesh = box(w, h, d, mat, x + px, y, z + pz, parent);
    if (mat.normalMap) {
      const { uv, position, normal } = mesh.geometry.attributes;
      for (let i = 0; i < uv.count; i++) {
        const u = normal.getX(i) ? position.getZ(i) + pz : position.getX(i) + px;
        const v = normal.getY(i) ? position.getZ(i) + pz : position.getY(i) + y;
        uv.setXY(i, u / 2, v / 2);
      }
    }
    return mesh;
  }
  function wall(px, y, pz, w, h, d, mat = plaster) {
    const mesh = part(px, y, pz, w, h, d, mat);
    solidBounds(x + px, y, z + pz, w, h, d);
    return mesh;
  }
  function furnish(name, px, y, pz, w, h, d, rotation = 0) {
    const model = assets[name].clone();
    model.scale.set(w, h, d);
    model.rotation.y = rotation;
    model.position.set(x + px, y, z + pz);
    decor.add(model);
    if (h > .2) addCollider(model);
  }
  const stairs = { center: x - 5.7, width: 2, start: z - 5, end: z + .6 };
  part(0, .1, 0, 16, .04, 16, floorboards);
  // The stair opening and its collision surface share the same deck edges.
  function deck(px, pz, w, d) {
    addCollider(part(px, storey - .09, pz, w, .18, d, floorboards), true);
  }
  deck(1.65, 0, 12.7, 16);
  deck(-7.35, 0, 1.3, 16);
  deck(-5.7, 4.3, 2, 7.4);
  deck(-5.7, -7.15, 2, 1.7);
  const risers = 17, run = stairs.end - stairs.start;
  stairs.treadHeight = pz => .12 + (storey - .12) *
    THREE.MathUtils.clamp(Math.ceil((pz - stairs.start) * risers / run), 0, risers) / risers;
  for (let i = 0; i < risers; i++) {
    const pz = stairs.start - z + run * (i + .5) / risers;
    const top = stairs.treadHeight(pz + z);
    part(-5.7, top / 2, pz, 2, top, run / risers, plaster);
    part(-5.7, top, pz, 2, .04, .35, furnitureWood);
    if (i % 2 === 0) part(-4.73, top + .42, pz, .045, .84, .045, iron);
  }
  part(-4.73, storey / 2 + 1, -2.2, .075, .08, 6.35, iron).rotation.x = -Math.atan2(storey - .12, 5.6);
  for (const px of [-6.72, -4.68]) {
    solidBounds(x + px, 1.98, z - 2.85, .1, 3.96, 6.9);
    for (let i = 0; i <= 11; i++) part(px, storey + .46, -6.3 + i * .62, .045, .92, .045, iron);
    part(px, storey + .94, -2.85, .095, .08, 6.9, furnitureWood);
  }
  wall(-5.7, storey + .45, -6.3, 2, .9, .1, paint);
  for (const level of [0, storey]) {
    const mid = level + storey / 2;
    for (const sign of [-1, 1]) {
      wall(sign * 8, mid, 0, .28, storey, 16);
      part(sign * 8.16, mid, 0, .08, storey, 16, brick);
      part(sign * 7.84, level + .64, 0, .045, 1.28, 16, paint);
      for (const center of [2.9, 6.1]) {
        const px = center * sign;
        for (const dy of [.49, 2.76]) {
          part(px, level + dy, 8, 3.2, dy < 1 ? .98 : .58, .32, brick);
        }
        for (const edge of [-1, 1]) {
          part(px + edge * 1.32, mid, 8, .56, storey, .32, brick);
          part(px + edge * 1.04, level + 1.72, 8, .1, 1.58, .22, trim);
        }
        part(px, level + 1.72, 8, 2.1, 1.49, .04, glass);
        part(px, level + 1.72, 8, .065, 1.49, .15, iron);
        part(px, level + 2.05, 8, 2.08, .07, .15, iron);
        part(px, level + .96, 8, 2.35, .12, .62, trim);
        if (center === 6.1 && !level) {
          for (const tilt of [-.17, .22]) part(px, 1.76 + tilt, 8.21, 2.62, .18, .06, furnitureWood).rotation.z = tilt;
        }
      }
      part(sign * 7.85, mid, 8, .3, storey, .32, brick);
      const inner = level ? 0 : .81;
      solidBounds(x + sign * (4 + inner / 2), mid, z + 8, 8 - inner, storey, .34);
    }
    wall(0, mid, -8, 16, storey, .28);
    part(0, mid, -8.17, 16, storey, .08, brick);
    // A central corridor connects the rooms and the west stairwell.
    for (const [pz, span] of [[-5.8, 4.4], [3.25, 9.5]]) {
      wall(1.7, mid, pz, .18, storey, span);
      part(1.59, level + .64, pz, .045, 1.28, span, paint);
      part(1.54, level + 1.3, pz, .09, .08, span, furnitureWood);
    }
    wall(-1.7, mid, 4.8, .18, storey, 6.4, paint);
    wall(5.8, mid, 0, 4.4, storey, .16);
    const base = level || .12;
    furnish('bedDouble', 5.8, base, -5.9, 2.65, .93, 3.3);
    furnish('bookcaseOpen', 4.9, base, .6, 2.4, 2.28, .75);
    furnish('loungeSofa', -5, base, 2.75, 3, 1.06, 1.2);
    furnish('rugRectangle', -5, base, 4.95, 4.2, .024, 2.9);
    furnish('chair', -3.45, base, 5.3, .68, 1, .76, -Math.PI / 2);
    furnish('table', -5.25, base, 5, 1.9, .8, 1.06);
    furnish('desk', 5.3, base, 6.7, 2.3, .86, 1.22, Math.PI);
    furnish('lampRoundFloor', -7.25, base, 3.5, .62, 1.8, .62);
    placeLoot(level ? 'medkit' : 'water', x - 5.25, z + 5, base + .81);
    placeLoot(level ? 'largePack' : 'knife', x + 5.3, z + 6.7, base + .88);
    for (const pz of [-4, 4]) part(0, level + 2.82, pz, .3, .08, 1.25, bulb);
  }
  part(0, storey * 1.5, 8, 2.6, storey, .32, brick);
  for (const sign of [-1, 1]) {
    part(sign * 1.055, 1.53, 8, .49, 3.06, .39, plaster);
    part(sign * .84, 1.27, 8, .12, 2.54, .42, iron);
    part(sign * 7.98, 3, 8.2, .14, 6, .18, iron);
  }
  wall(0, 2.75, 8, 1.64, .6, .35);
  part(0, 2.93, 8.6, 3.7, .14, 1.7, iron);
  part(0, 2.79, 8.48, 1.14, .11, .19, bulb);
  part(0, 2.64, 8.2, 1.36, .34, .035, numberPlate());
  part(0, 3.09, 8.2, 16.45, .16, .32, trim);
  wall(0, storey * 2, 0, 16.7, .27, 16.7, iron);
  part(0, 6.43, 0, 16.1, .46, 16.1, brick);
  for (const px of [-4, 4]) part(px, 7.13, -3, 1.3, 1.4, 1.2, plaster);
  const hinge = new THREE.Group(), door = new THREE.Group();
  hinge.position.set(x - .78, .1, z + 8);
  hinge.add(door);
  scene.add(hinge);
  box(1.56, 2.34, .085, furnitureWood, .78, 1.17, 0, door);
  for (const sign of [-1, 1]) {
    for (const py of [.52, 1.62]) box(1.27, .84, .04, paint, .78, py, sign * .055, door);
    box(.12, .34, .06, iron, 1.39, 1.02, sign * .09, door);
    box(.28, .044, .07, trim, 1.3, 1.05, sign * .14, door);
  }
  batchVillageParts(door);
  batchVillageParts(shell);
  batchVillageParts(decor);
  for (const mesh of shell.children) {
    mesh.castShadow = [plaster, paint, iron, brick, floorboards].includes(mesh.material);
  }
  for (const mesh of door.children) mesh.castShadow = mesh.material === furnitureWood;
  mapBuildings.push({ x, z, width: 16, depth: 16, enterable: true, pilot: true });
  return { x, z, shell, decor, stairs, door: { front: x, z: z + 8, hinge, door,
    doorBounds: addCollider(door), swing: 1, open: false, pilot: true } };
}
