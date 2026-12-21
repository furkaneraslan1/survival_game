import * as T from 'three';
import { buildDistrict } from './chapter-scene.js';
import { createCounty } from './county-world.js';
import { createCollision } from './story-collision.mjs';
import {
  campus,
  intake,
  fromCampus,
  fromIntake,
  toIntake,
  encounters,
  floorAt,
  spawn,
  distance,
} from './story-route.mjs';
import { meshHeight } from './county-land.mjs';

export function createStoryWorld(scene, assets, trees) {
  const collision = createCollision();
  const county = createCounty(scene, { story: true, trees, attach: collision.attach });
  const { stream, ground, nature } = county;
  const doors = [];
  function site(origin, transform, inverse, waterworks) {
    const group = new T.Group();
    group.position.set(
      origin.x,
      meshHeight(origin.x, origin.z - (waterworks ? 91 : 0)) + (waterworks ? 0.085 : 0.082),
      origin.z
    );
    group.rotation.y = waterworks ? 0 : Math.PI;
    scene.add(group);
    const area = buildDistrict(group, assets, { waterworks });
    for (const wall of area.walls) {
      const { x, z } = transform(wall);
      collision.solid(x, z, wall.w * 2, wall.d * 2, wall.height, 0, wall);
    }
    for (const door of area.doors) {
      door.location = transform(door.location);
      doors.push(door);
    }
    return (p) => area.illuminate(inverse(p));
  }
  const hospital = site(campus, fromCampus, fromCampus, false);
  const safeZone = site(intake, fromIntake, toIntake, true);
  const stops = makeStops(scene, collision);
  function update(p, time) {
    stream.seek(p.x, p.z);
    if (stream.waiting) stream.pump(4);
    ground.update(p, time);
    nature.update(p);
    hospital(p);
    safeZone(p);
    for (const stop of stops) stop.visible = distance(p, stop.position) < 250;
  }
  // Build nearby ground before the first frame, then stream ahead while walking.
  stream.seek(spawn.x, spawn.z);
  stream.pump(30);
  return { ...collision, stream, doors, update, nature };
}

function makeStops(scene, collision) {
  const cube = new T.BoxGeometry();
  const tire = new T.CylinderGeometry(0.4, 0.4, 0.27, 14),
    rim = new T.CylinderGeometry(0.2, 0.2, 0.29, 12);
  const rubber = new T.MeshStandardMaterial({ color: 0x20201f }),
    alloy = new T.MeshStandardMaterial({ color: 0x919287 });
  const materials = new Map();
  function label(trail) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 192;
    const c = canvas.getContext('2d');
    c.fillStyle = trail ? '#6a4928' : '#164b42';
    c.fillRect(0, 0, 768, 192);
    c.strokeStyle = '#e2d9bf';
    c.lineWidth = 6;
    c.strokeRect(9, 9, 750, 174);
    c.fillStyle = '#ffedbd';
    c.font = 'bold 64px Arial';
    c.fillText('07   WATERWORKS   ↑', 36, 91, 692);
    c.font = 'bold 34px monospace';
    c.fillText(trail ? 'WEST TRAIL    /    AID CACHE' : 'LAUREL AVE    /    AID CACHE', 38, 149);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    return new T.MeshBasicMaterial({ map });
  }
  const signs = [label(false), label(true)];
  const plane = new T.PlaneGeometry(3, 0.75);
  return encounters.map(({ x, z, angle, trail, index }) => {
    const g = new T.Group();
    g.position.set(x, floorAt(x, z), z);
    g.rotation.y = angle;
    scene.add(g);
    function box(u, y, v, w, h, d, color) {
      if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color }));
      const part = new T.Mesh(cube, materials.get(color));
      part.position.set(u, y, v);
      part.scale.set(w, h, d);
      part.castShadow = part.receiveShadow = true;
      g.add(part);
    }
    const iron = 0x344442;
    box(0, 0.44, 0, 1.58, 1.12, 0.88, 0x806143);
    box(0, 0.99, 0, 1.64, 0.08, 0.92, 0xb19c78);
    for (const s of [-1, 1]) {
      box(s * 0.58, 0.48, 0, 0.063, 1.11, 0.94, iron);
      box(s * 0.67, 1.37, 0.46, 0.085, 3.2, 0.085, iron);
    }
    box(0, 0.56, -0.446, 0.43, 0.43, 0.025, 0xf1edce);
    box(0, 0.56, -0.465, 0.3, 0.09, 0.02, 0xa83220);
    box(0, 0.56, -0.465, 0.09, 0.3, 0.02, 0xa83220);
    box(0, 2.63, 0.46, 3.1, 0.84, 0.13, iron);
    const sign = new T.Mesh(plane, signs[Number(trail)]);
    sign.rotation.y = Math.PI;
    sign.position.set(0, 2.63, 0.38);
    g.add(sign);
    collision.solid(x, z, 1.64, 1.02, 1.03, angle);
    for (const s of [-1, 1]) {
      const post = g.localToWorld(new T.Vector3(s * 0.67, 0, 0.46));
      collision.solid(post.x, post.z, 0.1, 0.1, 3);
    }
    if (!trail) {
      const offset = -5.4;
      const pos = g.localToWorld(new T.Vector3(offset, 0, 4));
      const h = floorAt(pos.x, pos.z) - g.position.y;
      const paint = index % 2 ? 0xa9442c : 0x527670;
      box(offset, h + 0.7, 4, 2.1, 0.75, 4.7, paint);
      box(offset, h + 1.25, 4, 1.97, 0.65, 2.85, 0x273337);
      box(offset, h + 1.6, 4, 2.02, 0.12, 2.89, paint);
      for (const side of [-1, 1]) {
        box(offset + side * 0.74, h + 0.76, 1.64, 0.49, 0.21, 0.08, 0xffdba8);
        box(offset + side * 0.99, h + 1.24, 4, 0.09, 0.67, 0.14, paint);
        for (const end of [-1, 1]) {
          const wheel = new T.Mesh(tire, rubber);
          wheel.position.set(offset + side * 1.03, h + 0.36, 4 + end * 1.43);
          wheel.rotation.z = Math.PI / 2;
          g.add(wheel);
          const hub = new T.Mesh(rim, alloy);
          hub.rotation.z = Math.PI / 2;
          hub.position.copy(wheel.position);
          g.add(hub);
        }
      }
      collision.solid(pos.x, pos.z, 2.25, 4.7, 1.66, angle);
    }
    return g;
  });
}
