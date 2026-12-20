import * as THREE from 'three';
import { streamModel } from './streaming.js';
import garagesUrl from './assets/selected/RE02.glb?url';

export const workshop = { x: -59, z: 215, code: 'RW01' };
export const garages = { x: 36, z: -382, code: 'RE02' };
export const bays = [-7.96, .1, 4.34];
export const workshopVisits = {
  RW01: [workshop.x - 1.35, workshop.z + 6.6],
  RE02: [garages.x + 9, garages.z, Math.PI / 2],
};

export function workshopFloor(x, z) {
  x -= workshop.x;
  z -= workshop.z;
  if (Math.abs(x) < 3 && Math.abs(z) <= 2.1) return .19;
  if (Math.abs(x + 1.52) < 1.42 && z > 2 && z < 3.8) return .18;
  return null;
}

export function addWorkshop(scene, { box, solidBounds, mapBuildings, addCollider, chests }) {
  const { x, z } = workshop;
  const base = .19;
  mapBuildings.push({ ...workshop, width:6, depth:4, enterable:true });
  const wall = (dx, dz, w, d, h = 3.1, bottom = 0) =>
    solidBounds(x + dx, base + bottom + h / 2, z + dz, w, h, d);
  wall(0,-2,6,.15);
  for (const side of [-1,1]) wall(side * 2.96,0,.17,4);
  wall(-2.58,2,.86,.2);
  wall(1.025,2,3.95,.2);
  wall(-1.55,2,1.2,.2,.85,2.25);
  wall(0,0,6.7,4.8,.18,2.97);
  for (const post of [-2.82,-.24]) wall(post,3.71,.14,.14,2.4);
  wall(-1.52,3,3.22,2.2,.16,2.31);
  wall(-1.49,-1.44,2.4,.93,1);
  wall(1.55,-1.26,1.56,.87,.72);

  // Keep pivots, collisions and inventory independent of streamed render meshes.
  const hinge = new THREE.Group();
  hinge.position.set(x - 2.15,base,z + 2.13);
  scene.add(hinge);
  const door = box(1.17,2.2,.095,new THREE.MeshBasicMaterial(),.59,1.11,0,hinge);
  door.visible = false;
  const entry = { hinge, door, base, front:x - 1.56, z:z + 2.13, native:true,
    open:false, swing:1, doorBounds:addCollider(door) };
  const group = new THREE.Group();
  group.position.set(x + 1.55,base,z - 1.26);
  scene.add(group);
  const lid = new THREE.Group();
  lid.position.set(0,.67,-.43);
  group.add(lid);
  const initial = ['AX03','salvage'];
  const chest = { group, lid, initial, contents:[...initial], built:false };
  chests.push(chest);
  streamModel('./catalog/buildings/RW01.glb',x,z,106,model => {
    model.position.set(x,base,z);
    const leaf = model.getObjectByName('Door'), top = model.getObjectByName('Lid');
    model.traverse(o => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    leaf.position.setScalar(0);
    top.position.setScalar(0);
    hinge.add(leaf);
    lid.add(top);
    model.name = 'RW01';
    scene.add(model);
    return () => {
      // Return the moving meshes to the pack for texture disposal.
      model.add(leaf,top);
      scene.remove(model);
    };
  });
  return { entry, chest };
}

export function addGarages(scene, { solidBounds, mapBuildings }) {
  const { x, z } = garages;
  for (const [index, center] of bays.entries()) {
    const cz = z + center;
    mapBuildings.push({ code:'RE02', x, z:cz, width:5.6, depth:3.35, enterable:true });
    solidBounds(x - 2.71,1.15,cz,.23,2.3,3.35);
    for (const side of [-1,1]) {
      solidBounds(x,1.15,cz + side * 1.64,5.6,2.3,.15);
      // The three open doors have different angles. Approximate each in short sections.
      for (let i = 0; i < 5; i++) {
        const t = (i + .5) / 5;
        const dx = [1.14,.46,1.41][index];
        const dz = [.95,.1,-.73][index];
        solidBounds(x + 2.78 + dx * t,1,cz + side * (1.5 + dz * t),dx / 5 + .06,2,Math.abs(dz) / 5 + .06);
      }
    }
    solidBounds(x,2.16,cz,5.6,.16,3.4);
  }
  streamModel(garagesUrl,x,z,108,model => {
    model.name = 'RE02';
    model.position.set(x,.02,z);
    model.scale.y = 1.1;
    model.traverse(o => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    scene.add(model);
    return () => scene.remove(model);
  });
}
