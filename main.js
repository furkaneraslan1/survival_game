import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { items, drawMap } from './field-menu.js';
import { applyLanguage, t } from './language.js';
import { addLandscape, districtCenter, elevation, roads, roadCenter, surface, worldLimit } from './landscape.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9ae9e);
scene.fog = new THREE.FogExp2(0xa9ae9e, .0049);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .1, 365);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
function updateRenderScale() {
  const pixelBudget = 2560 * 1440;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(pixelBudget / (innerWidth * innerHeight))));
}
updateRenderScale();
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xc7d8e5, 0x61624b, 1.7));
const sun = new THREE.DirectionalLight(0xffdfae, 2.45);
const sunOffset = new THREE.Vector3(-15, 28, 12);
sun.position.copy(sunOffset);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35 });
scene.add(sun, sun.target);
const sky = new THREE.Mesh(new THREE.SphereGeometry(345, 20, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    horizon: { value: scene.fog.color },
    zenith: { value: new THREE.Color(0x576d83) },
  },
  vertexShader: `
    varying vec3 direction;
    void main() {
      direction = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec3 direction;
    uniform vec3 horizon;
    uniform vec3 zenith;
    void main() {
      float altitude = max(0.0, normalize(direction).y);
      gl_FragColor = vec4(mix(horizon, zenith, smoothstep(0.0, 0.68, altitude)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
}));
sky.renderOrder = -10;
scene.add(sky);
const mat = color => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
const forest = addLandscape(scene);
function box(w, h, d, material, x, y, z, parent = scene) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const walls = [];
const houses = [];
const mapBuildings = [];
const lootItems = [];
const structures = new Map();
const builtDoors = [];
const logPiles = [];
const plaster = surface('#898274');
const masonry = surface('#766c60', 'brick', 3);
const shingles = surface('#4c4840', 'roof', 3);
const tileRoof = surface('#705548', 'roof', 3);
const pathGravel = surface('#766953', 'soil', 4);
const doorWood = surface('#654f38');
const trim = mat(0xada08a);
const darkGlass = mat(0x2b3837);
const floorboards = surface('#786451', 'planks', 2);
const furnitureWood = surface('#655140', 'planks');
const fabric = [mat(0x685043), mat(0x414e45), mat(0x605745)];
const linen = mat(0xaca697);
const ceramic = mat(0xb9af94);
const knifeMetal = mat(0xc6d0c5);
const packFabric = [mat(0x838859), mat(0xa9784a)];
const clue = new THREE.MeshStandardMaterial({ color: 0xf0bd68, emissive: 0x8e4e15 });
const houseLamp = new THREE.PointLight(0xffd3a0, 0, 9);
scene.add(houseLamp);

function batchFurniture(group) {
  const batches = new Map();
  for (const part of group.children) {
    part.updateMatrix();
    if (!batches.has(part.material)) batches.set(part.material, []);
    batches.get(part.material).push(part.geometry.applyMatrix4(part.matrix));
  }
  group.clear();
  for (const [material, geometries] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    mesh.receiveShadow = true;
    group.add(mesh);
    for (const geometry of geometries) geometry.dispose();
  }
}
function placeLoot(type, x, z, y = 1.07) {
  const mesh = new THREE.Group();
  if (type === 'axe') {
    addAxe(mesh);
  } else if (type === 'knife') {
    box(.1, .07, .45, knifeMetal, 0, 0, -.12, mesh);
    box(.11, .09, .23, furnitureWood, 0, 0, .21, mesh);
  } else if (type === 'bandage') {
    box(.33, .13, .22, linen, 0, .027, 0, mesh);
    box(.05, .01, .17, fabric[0], 0, .098, 0, mesh);
    box(.16, .01, .04, fabric[0], 0, .1, 0, mesh);
  } else {
    const large = type === 'largePack';
    box(large ? .55 : .42, large ? .48 : .37, .29, packFabric[Number(large)], 0, .19, 0, mesh);
    box(.29, .17, .09, fabric[1], 0, .13, -.16, mesh);
    box(.18, .055, .07, furnitureWood, 0, large ? .46 : .4, 0, mesh);
  }
  mesh.position.set(x, y, z);
  scene.add(mesh);
  lootItems.push({ type, mesh, taken: false });
}
function addAxe(mesh) {
  box(.077, .077, .68, furnitureWood, 0, 0, .04, mesh);
  const head = new THREE.Shape();
  head.moveTo(-.07, -.36);
  head.lineTo(.14, -.42);
  head.quadraticCurveTo(.19, -.27, .144, -.13);
  head.lineTo(-.07, -.21);
  head.closePath();
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(head, {
    depth: .05, bevelEnabled: true, bevelThickness: .016, bevelSize: .013, bevelSegments: 1, steps: 1,
  }), knifeMetal);
  blade.rotation.x = Math.PI / 2;
  blade.position.y = .025;
  blade.castShadow = true;
  mesh.add(blade);
}

function addCollider(mesh, walkable = false) {
  mesh.updateWorldMatrix(true, false);
  const bounds = new THREE.Box3().setFromObject(mesh);
  bounds.walkable = walkable;
  walls.push(bounds);
  return bounds;
}
function wall(x, z, width, depth, height = 3.8) {
  return addCollider(box(width, height, depth, plaster, x, height / 2, z));
}
function gabledRoof(x, z, width, depth, height, parent, material = shingles, gableMaterial = masonry) {
  const pitch = .38;
  const half = width / 2 + .42;
  for (const side of [-1, 1]) {
    const panel = box(half / Math.cos(pitch), .15, depth + .9, material,
      x + side * half / 2, height + half * Math.tan(pitch) / 2, z, parent);
    panel.rotation.z = -side * pitch;
  }
  const gable = new THREE.Shape();
  gable.moveTo(-width / 2, 0);
  gable.lineTo(0, half * Math.tan(pitch));
  gable.lineTo(width / 2, 0);
  gable.closePath();
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.ShapeGeometry(gable), gableMaterial);
    panel.position.set(x, height - .04, z + side * depth / 2);
    panel.rotation.y = side < 0 ? Math.PI : 0;
    panel.castShadow = true;
    parent.add(panel);
  }
}
function windowFrame(x, z, height, side) {
  box(.14, 1.18, 1.4, trim, x, height, z);
  box(.16, .98, 1.17, darkGlass, x - side * .07, height, z);
  box(.1, .98, .06, trim, x - side * .17, height, z);
}
const STOREY = 3.05;
const STAIR_RUN = 4.65;
function addStairs(x, z, side, decor, upper) {
  const center = x + side * 2.58;
  const width = 1.72;
  const start = z - 3.38;
  const end = start + STAIR_RUN;
  const left = center - width / 2, right = center + width / 2;
  const steps = 16;
  const tread = STAIR_RUN / steps;
  for (let index = 0; index < steps; index++) {
    const top = (index + 1) * STOREY / steps;
    box(width, top, tread, furnitureWood, center, top / 2, start + (index + .5) * tread, decor);
  }
  function deck(minX, maxX, minZ, maxZ) {
    const slab = box(maxX - minX, .16, maxZ - minZ, floorboards,
      (minX + maxX) / 2, STOREY - .08, (minZ + maxZ) / 2, upper);
    addCollider(slab, true);
  }
  deck(x - 3.88, left, z - 3.88, z + 3.88);
  deck(right, x + 3.88, z - 3.88, z + 3.88);
  deck(left, right, end, z + 3.88);
  // The deck opening continues behind the first tread so the lower entry has headroom.
  for (const edge of [left, right]) {
    addCollider(box(.09, .78, end - (z - 3.88), furnitureWood,
      edge, STOREY + .39, (end + z - 3.88) / 2, upper));
  }
  return { center, width, start, end };
}

function addBed(decor, x, z, y, style) {
  addCollider(box(1.4, .39, 2.12, furnitureWood, x, y + .27, z, decor));
  box(1.34, .23, 2.03, linen, x, y + .57, z, decor);
  box(1.39, .08, 1.35, style, x, y + .71, z + .31, decor);
  box(.79, .11, .42, ceramic, x, y + .745, z - .68, decor);
}
function addCabinet(decor, x, z, y) {
  addCollider(box(.63, 1.65, 1.38, furnitureWood, x, y + .83, z, decor));
  for (const level of [.42, .91, 1.38]) box(.69, .037, 1.22, trim, x, y + level, z, decor);
}
function addTable(decor, x, z, y, width = 1.7) {
  addCollider(box(width, .14, 1.02, furnitureWood, x, y + .93, z, decor));
  for (const dx of [-width / 2 + .18, width / 2 - .18]) for (const dz of [-.36, .36]) {
    box(.11, .83, .11, furnitureWood, x + dx, y + .46, z + dz, decor);
  }
  box(.18, .15, .18, ceramic, x - width / 2 + .21, y + 1.07, z + .28, decor);
}

function house(x, z, side, contents, layout) {
  const twoStoreys = layout === 'farmhouse';
  const height = twoStoreys ? STOREY + 2.92 : layout === 'workshop' ? 3.44 : 3.72;
  const front = x - side * 4;
  box(8, .12, 8, floorboards, x, .06, z);
  wall(x + side * 4, z, .3, 8, height);
  wall(x, z - 4, 8, .3, height);
  wall(x, z + 4, 8, .3, height);
  wall(front, z - 2.65, .3, 2.7, height);
  wall(front, z + 2.65, .3, 2.7, height);
  addCollider(box(.3, height - 2.6, 2.6, plaster, front, (height + 2.6) / 2, z));
  const roof = new THREE.Group();
  scene.add(roof);
  gabledRoof(x, z, 8, 8, height, roof, layout === 'workshop' ? shingles : tileRoof);
  if (layout !== 'workshop') box(.75, 1.35, .7, masonry, x + side * 2, height + .75, z + 2.65, roof);
  for (const offset of [-2.65, 2.65]) {
    windowFrame(front - side * .16, z + offset, 1.8, side);
    if (twoStoreys) windowFrame(front - side * .16, z + offset, STOREY + 1.62, side);
  }
  if (layout === 'workshop') {
    box(.25, .31, 3.12, furnitureWood, front - side * .37, 2.65, z);
  }
  box(1.5, .09, 2.9, masonry, front - side * .65, .045, z);
  const approach = box(5.1, .028, 1.48, pathGravel, front - side * 3.43, .03, z);
  approach.name = 'House approach';
  const hinge = new THREE.Group();
  hinge.position.set(front, 0, z - 1.25);
  scene.add(hinge);
  const door = box(.16, 2.6, 2.5, doorWood, 0, 1.3, 1.25, hinge);
  const doorBounds = addCollider(door);
  box(.25, .13, .13, trim, -side * .12, 1.2, 2.1, hinge);

  const decor = new THREE.Group(), upper = new THREE.Group();
  scene.add(decor);
  if (twoStoreys) scene.add(upper);
  const style = fabric[houses.length % fabric.length];
  let tableX = x + side * 1.35, tableZ = z, tableY = 0;
  let stairs;
  if (twoStoreys) {
    stairs = addStairs(x, z, side, decor, upper);
    addTable(decor, x - side * 1.8, z + 2.45, 0);
    addCabinet(decor, x - side * 3.35, z - 2.46, 0);
    box(2.8, .035, 1.95, style, x - side * 1.36, .14, z + .94, decor);
    addBed(upper, x - side * 2.3, z - 2.49, STOREY, style);
    addCabinet(upper, x - side * 3.24, z + 2.55, STOREY);
    tableX = x - side * .42;
    tableZ = z + 1.84;
    tableY = STOREY;
    addTable(upper, tableX, tableZ, tableY);
    box(2.1, .035, 1.8, style, tableX, STOREY + .035, tableZ + .34, upper);
  } else if (layout === 'workshop') {
    tableX = x + side * 2.75;
    tableZ = z - .67;
    addTable(decor, tableX, tableZ, 0, 1.92);
    addCabinet(decor, x + side * 3.4, z + 2.63, 0);
    for (const offset of [-.58, .58]) {
      addCollider(box(.78, .62, .8, furnitureWood, x - side * 2.45 + offset, .43, z - 2.94, decor));
    }
    box(2.4, .055, .8, style, x - side * 2.08, .15, z + 1.64, decor);
  } else {
    addTable(decor, tableX, tableZ, 0);
    addBed(decor, x + side * 2.55, z - 2.45, 0, style);
    addCabinet(decor, x + side * 3.43, z + 2.14, 0);
    box(3.2, .035, 2.55, style, x - side * .25, .14, z + .34, decor);
    addCollider(box(2, .56, .95, style, x - side * .75, .42, z + 2.85, decor));
    box(2, .5, .22, style, x - side * .75, .79, z + 3.22, decor);
  }
  const tableGroup = twoStoreys ? upper : decor;
  box(.22, .24, .22, clue, tableX + side * .55, tableY + 1.13, tableZ - .31, tableGroup);
  batchFurniture(decor);
  if (twoStoreys) batchFurniture(upper);
  contents.forEach((type, i) =>
    placeLoot(type, tableX + (i - (contents.length - 1) / 2) * .55, tableZ, tableY + 1.07));
  houses.push({ x, z, front, side, hinge, roof, decor, upper, stairs, doorBounds, door, open: false, layout });
  mapBuildings.push({ x, z, width: 8, depth: 8, enterable: true });
}
for (const [side, z, central, loot, layout] of [
  [-1, -222, true, ['smallPack'], 'farmhouse'], [1, -124, true, ['axe'], 'workshop'], [-1, -47, true, [], 'cottage'],
  [1, 63, true, ['axe'], 'farmhouse'], [-1, 137, true, ['knife'], 'cottage'], [1, 223, true, [], 'workshop'],
  [-1, -226, false, ['bandage'], 'cottage'], [-1, -109, false, ['axe'], 'workshop'], [-1, 113, false, ['largePack'], 'farmhouse'],
  [1, -197, false, [], 'workshop'], [1, -52, false, ['bandage'], 'farmhouse'], [1, 164, false, ['axe'], 'cottage'],
]) {
  house(central ? roadCenter(z) + side * 14 : districtCenter(side, z) + side * 15, z, side, loot, layout);
}
for (const side of [-1, 1]) {
  for (const z of [-268, 110, 269].map(z => z + side * 7)) {
    const width = 6.8 + Math.random() * 3;
    const depth = 7.5 + Math.random() * 2;
    const height = 3.3 + Math.random() * 2;
    const x = roadCenter(z) + side * (12 + Math.random() * 6);
    const building = box(width, height, depth, masonry, x, height / 2, z);
    addCollider(building);
    mapBuildings.push({ x, z, width, depth, enterable: false });
    gabledRoof(x, z, width, depth, height, scene);
    const facade = x - side * width / 2;
    windowFrame(facade, z - 2.15, 1.6, side);
    windowFrame(facade, z + 2.15, 1.6, side);
    box(.18, 2.25, 1.12, doorWood, facade - side * .08, 1.125, z);
  }
}
if (import.meta.env.DEV && new URLSearchParams(location.search).has('unity-export')) {
  const gameplayObjects = new Set([sky, sun.target, ...lootItems.map(item => item.mesh)]);
  const worldObjects = scene.children.filter(object => !gameplayObjects.has(object));
  window.exportUnityVillage = async () => {
    const { exportVillage } = await import('./unity-export.js');
    return exportVillage(worldObjects);
  };
}
const BUILD_TILE = 3;
const WALL_HEIGHT = 2.55;
const buildPieces = {
  wall: { cost: 3, height: WALL_HEIGHT, depth: .2 },
  doorway: { cost: 4, height: WALL_HEIGHT, depth: .2 },
  floor: { cost: 2, height: .14, depth: BUILD_TILE },
  roof: { cost: 5, height: .19, depth: BUILD_TILE },
};
const buildDirections = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const ghostMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: .37, depthWrite: false });
const buildGhost = new THREE.Group();
scene.add(buildGhost);
buildGhost.visible = false;

function buildMesh(group, type, material, collidable = false) {
  const { height, depth } = buildPieces[type];
  const add = (w, h, d, x, y, z) => {
    const piece = box(w, h, d, material, x, y, z, group);
    if (collidable) addCollider(piece, type === 'roof' || type === 'floor');
    else piece.castShadow = false;
    return piece;
  };
  if (type === 'doorway') {
    for (const side of [-1, 1]) add(.79, height, depth, side * 1.105, height / 2, 0);
    add(1.42, .45, depth, 0, height - .225, 0);
  } else {
    add(BUILD_TILE, height, depth, 0, height / 2, 0);
  }
}
function createStructure(site) {
  const { type, key, x, z, y, rotation, base } = site;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotation;
  scene.add(group);
  const limit = walls.length;
  buildMesh(group, type, type === 'roof' ? shingles : floorboards, true);
  let door, marker;
  if (type === 'doorway') {
    const hinge = new THREE.Group();
    hinge.position.set(-.705, 0, 0);
    group.add(hinge);
    const leaf = box(1.35, 2.07, .13, doorWood, .68, 1.035, 0, hinge);
    box(.13, .095, .22, trim, 1.18, 1.02, 0, hinge);
    door = { front: x, z, base, hinge, door: leaf, open: false, swing: 1, doorBounds: addCollider(leaf) };
    builtDoors.push(door);
  }
  if (type === 'floor' || type === 'roof') {
    marker = { x, z, width: BUILD_TILE, depth: BUILD_TILE, enterable: true, built: true };
    mapBuildings.push(marker);
  }
  structures.set(key, { type, base, group, bounds: walls.slice(limit), door, marker });
}
function person(zombie = false) {
  const group = new THREE.Group();
  function part(geometry, material, x, y, z, parent = group) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    part.castShadow = true;
    parent.add(part);
    return part;
  }
  function oval(width, height, depth, material, x, y, z, parent = group) {
    const mesh = part(new THREE.SphereGeometry(1, 12, 7), material, x, y, z, parent);
    mesh.scale.set(width / 2, height / 2, depth / 2);
    return mesh;
  }
  function taper(top, bottom, height, depth, material, x, y, z, parent = group) {
    const mesh = part(new THREE.CylinderGeometry(top, bottom, height, 10, 1), material, x, y, z, parent);
    mesh.scale.z = depth;
    return mesh;
  }
  const skin = mat(zombie ? 0x87947b : 0xc49e7e);
  const shirt = mat(zombie ? 0x5d6954 : 0x394d46);
  const trousers = mat(zombie ? 0x4d5146 : 0x303a35);
  taper(.315, .23, .58, .61, shirt, 0, 1.19, 0);
  oval(.65, .33, .38, shirt, 0, 1.45, 0);
  oval(.49, .23, .32, trousers, 0, .89, 0);
  taper(.095, .115, .19, .95, skin, 0, 1.67, 0);
  oval(.42, .51, .43, skin, 0, 1.93, 0);
  for (const side of [-1, 1]) oval(.085, .14, .094, skin, side * .198, 1.93, 0);
  const faceZ = zombie ? .198 : -.198;
  const eyes = mat(zombie ? 0xd1b38b : 0x282c29);
  for (const x of [-.13, .13]) {
    oval(.119, .083, .06, mat(0x302b28), x * .77, 1.998, faceZ);
    oval(.05, .043, .03, eyes, x * .77, 1.998, faceZ * 1.17);
  }
  oval(.084, .13, .095, skin, 0, 1.94, faceZ);
  oval(.19, zombie ? .10 : .025, .07, mat(zombie ? 0x4d211d : 0x7a5146), 0, 1.823, faceZ);
  if (zombie) {
    box(.05, .15, .035, mat(0x6e302a), .16, 1.85, faceZ * 1.06, group);
    box(.12, .2, .02, mat(0x542d29), -.2, 1.32, .2, group);
  } else {
    const hair = mat(0x343128);
    oval(.43, .24, .45, hair, 0, 2.055, .035);
    oval(.378, .27, .25, hair, 0, 1.972, .106);
    taper(.13, .179, .095, 1.1, mat(0x50624d), 0, 1.622, 0);
    taper(.24, .241, .072, .66, mat(0x3b342a), 0, .95, 0);
  }
  const limbs = [];
  for (const x of [-.138, .138]) {
    const limb = new THREE.Group();
    limb.position.set(x, .8, 0);
    taper(.126, .098, .4, .95, trousers, 0, -.18, 0, limb);
    oval(.222, .24, .25, trousers, 0, -.36, -.012, limb);
    taper(.095, .071, .34, .99, trousers, 0, -.55, .014, limb);
    part(new RoundedBoxGeometry(.185, .137, .31, 1, .041), mat(0x34362e), 0, -.728, -.061, limb);
    group.add(limb);
    limbs.push(limb);
  }
  const arms = [];
  for (const x of [-.343, .343]) {
    const arm = new THREE.Group();
    arm.position.set(x, 1.6, 0);
    oval(.222, .24, .24, shirt, 0, -.085, 0, arm);
    taper(.103, .074, .31, 1.02, shirt, 0, -.244, 0, arm);
    taper(.084, .053, .261, 1, shirt, 0, -.535, 0, arm);
    oval(.119, .175, .12, skin, 0, -.707, -.012, arm);
    group.add(arm);
    arms.push(arm);
  }
  group.userData.limbs = limbs;
  group.userData.arms = arms;
  scene.add(group);
  return group;
}
function animatePerson(person, moving, time, zombie = false) {
  const swing = moving ? Math.sin(time * 8) * .55 : 0;
  person.userData.limbs[0].rotation.x = swing;
  person.userData.limbs[1].rotation.x = -swing;
  person.userData.arms[0].rotation.x = zombie ? -1.1 + swing * .2 : -swing;
  person.userData.arms[1].rotation.x = zombie ? -1.1 - swing * .2 : swing;
}
function blocked(x, z, radius = .35, base = elevation(x, z)) {
  return walls.some(w => !w.walkable && w.max.y > base + .19 && w.min.y < base + 1.64 &&
    x > w.min.x - radius && x < w.max.x + radius && z > w.min.z - radius && z < w.max.z + radius) ||
    forest.treesNear(x, z, radius + .48).some(tree =>
      tree.hits < 3 && Math.hypot(tree.x - x, tree.z - z) < radius + tree.size * .24);
}
function setDoor(house, open) {
  house.open = open;
  house.hinge.rotation.y = open ? (house.swing ?? -house.side) * Math.PI / 2 : 0;
  house.door.updateWorldMatrix(true, false);
  house.doorBounds.setFromObject(house.door);
}
function touchesDoor(house, position) {
  const { min, max } = house.doorBounds;
  return position.y < max.y && position.y + 1.65 > min.y &&
    position.x > min.x - .35 && position.x < max.x + .35 &&
    position.z > min.z - .35 && position.z < max.z + .35;
}
function stairHouseAt(x, z) {
  return houses.find(h => h.stairs && Math.abs(x - h.x) < 3.91 && Math.abs(z - h.z) < 3.91);
}
function stairHeight({ center, width, start, end }, x, z) {
  if (Math.abs(x - center) >= width / 2 || z >= end) return null;
  return Math.max(.12, THREE.MathUtils.clamp((z - start) / (end - start), 0, 1) * STOREY);
}
function canWalkAt(x, z, base) {
  if (blocked(x, z, .35, base)) return false;
  const house = stairHouseAt(x, z);
  const height = house ? stairHeight(house.stairs, x, z) : null;
  return height === null || Math.abs(height - base) < .46;
}
function walkingHeight(x, z, previousHeight) {
  const house = stairHouseAt(x, z);
  if (house) {
    const height = stairHeight(house.stairs, x, z);
    return height ?? (previousHeight > STOREY - .18 ? STOREY : .12);
  }
  const floor = structures.get(tileKey('floor', Math.floor(x / BUILD_TILE), Math.floor(z / BUILD_TILE)));
  return floor ? floor.base + buildPieces.floor.height : elevation(x, z);
}
function moveOnGround(position, step) {
  const x = THREE.MathUtils.clamp(position.x + step.x, -worldLimit, worldLimit);
  if (canWalkAt(x, position.z, position.y)) position.x = x;
  const z = THREE.MathUtils.clamp(position.z + step.z, -worldLimit, worldLimit);
  if (canWalkAt(position.x, z, position.y)) position.z = z;
  position.y = walkingHeight(position.x, position.z, position.y);
}
const player = person();
const knifeArm = player.userData.arms[0];
knifeArm.rotation.order = 'YXZ';
const heldKnife = new THREE.Group();
box(.09, .11, .22, mat(0x3f3027), 0, 0, .04, heldKnife);
box(.14, .08, .05, mat(0x888e84), 0, 0, -.08, heldKnife);
box(.08, .045, .38, mat(0xd3ded8), 0, 0, -.28, heldKnife);
heldKnife.position.set(0, -.75, -.05);
heldKnife.rotation.x = -Math.PI / 2;
knifeArm.add(heldKnife);
heldKnife.visible = false;
const heldAxe = new THREE.Group();
addAxe(heldAxe);
heldAxe.position.copy(heldKnife.position);
heldAxe.rotation.copy(heldKnife.rotation);
knifeArm.add(heldAxe);
heldAxe.visible = false;

const MAX_HEALTH = 100;
const BITE_DAMAGE = 20;
const BITE_RANGE = 1.5;
const BITE_WINDUP = .32;
const meleeTimings = { knife: { duration: .44, impact: .16 }, axe: { duration: .7, impact: .33 } };
const FALL_DURATION = .72;
const zombies = [];
const corpses = [];
const keys = {};
const inventory = ['gun'];
let backpack = null;
let equipped = 'gun', animationTime = 0;
let selectedSlot = 0, openMenu = null, inventoryMessage = '';
let meleeSwing = null, meleeAim = 0, lastBite = -Infinity;
let wood = 0, buildMode = null, buildRotation = 0, noticeUntil = 0;
let yaw = 0, pitch = .16, health = MAX_HEALTH, score = 0, wave = 1, populationTick = 0, lastShot = 0, playing = false;
const overlay = document.querySelector('#overlay');
const healthEl = document.querySelector('#health');
const healthBar = document.querySelector('#health-bar');
const biteFlash = document.querySelector('#bite-flash');
const scoreEl = document.querySelector('#score');
const waveEl = document.querySelector('#wave');
const interaction = document.querySelector('#interaction');
const weaponEl = document.querySelector('#weapon');
const woodEl = document.querySelector('#wood-count');
const noticeEl = document.querySelector('#notice');
const menu = document.querySelector('#field-menu');
const inventoryView = document.querySelector('#inventory-view');
const mapView = document.querySelector('#map-view');
const buildView = document.querySelector('#build-view');
const showInventory = document.querySelector('#show-inventory');
const showMap = document.querySelector('#show-map');
const showBuild = document.querySelector('#show-build');
const resumeButton = document.querySelector('#resume');
const slots = document.querySelector('#inventory-slots');
const useItem = document.querySelector('#use-item');
const mapCanvas = document.querySelector('#world-map');
const startLabel = document.querySelector('#start-label');
const message = document.querySelector('#message');
let screen = 'intro';

function updateStartScreen() {
  message.textContent = t(screen, screen === 'death' ? score : undefined);
  startLabel.textContent = t({ intro: 'start', pause: 'resume', death: 'retry' }[screen]);
}
for (const choice of document.querySelectorAll('[data-language]')) {
  choice.addEventListener('click', () => {
    applyLanguage(choice.dataset.language);
    updateStartScreen();
    weaponEl.textContent = t(equipped);
  });
}
applyLanguage();
updateStartScreen();
weaponEl.textContent = t(equipped);

function capacity() {
  return backpack ? items[backpack].capacity : 3;
}
function equip(type) {
  if (!inventory.includes(type)) return;
  equipped = type;
  updateWeapon();
}
function selectSlot(index) {
  const type = inventory[index];
  if (!type) return;
  selectedSlot = index;
  inventoryMessage = '';
  if (type !== 'bandage') equip(type);
  renderInventory();
  slots.children[index]?.focus();
}
function renderInventory() {
  document.querySelector('#slot-count').textContent = inventory.length + ' / ' + capacity();
  document.querySelector('#pack-name').textContent = backpack ? t(backpack) : t('bagNone');
  slots.replaceChildren();
  for (let index = 0; index < capacity(); index++) {
    const type = inventory[index];
    const button = document.createElement('button');
    const label = document.createElement('strong');
    const detail = document.createElement('small');
    button.type = 'button';
    button.className = 'item-slot';
    button.disabled = !type;
    button.setAttribute('aria-pressed', String(Boolean(type && index === selectedSlot)));
    label.textContent = type ? t(type) : t('empty');
    detail.textContent = type ? (type === equipped ? t('held') : t(items[type].type)) : '';
    button.append(label, detail);
    button.addEventListener('click', () => selectSlot(index));
    slots.append(button);
  }
  const type = inventory[selectedSlot];
  document.querySelector('#selected-item').textContent = inventoryMessage || (type ? t(type) + ' · ' + t(items[type].type) : '');
  useItem.hidden = type !== 'bandage';
  useItem.disabled = health >= MAX_HEALTH;
}
useItem.addEventListener('click', () => {
  if (inventory[selectedSlot] !== 'bandage' || health >= MAX_HEALTH) return;
  health = Math.min(MAX_HEALTH, health + 20);
  updateHealth();
  inventory.splice(selectedSlot, 1);
  selectedSlot = Math.min(selectedSlot, inventory.length - 1);
  inventoryMessage = t('bandageUsed', health);
  renderInventory();
  slots.children[selectedSlot]?.focus();
});
function clearKeys() {
  for (const key in keys) keys[key] = false;
}
function fillBuildMenu() {
  document.querySelector('#build-wood').textContent = t('partCost', wood);
  const options = document.querySelector('#build-options');
  options.replaceChildren();
  for (const [type, { cost }] of Object.entries(buildPieces)) {
    const button = document.createElement('button');
    const name = document.createElement('strong');
    const detail = document.createElement('small');
    button.type = 'button';
    button.className = 'item-slot';
    button.disabled = wood < cost;
    name.textContent = t(type);
    detail.textContent = t('partCost', cost);
    button.append(name, detail);
    button.addEventListener('click', () => {
      setBuildMode(type);
      resumeGame();
    });
    options.append(button);
  }
}
function showMenu(name) {
  if (!playing && !openMenu) return;
  openMenu = name;
  setBuildMode(null);
  playing = false;
  clearKeys();
  if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
  document.querySelector('#menu-title').textContent = t(name);
  inventoryView.classList.toggle('hidden', name !== 'inventory');
  mapView.classList.toggle('hidden', name !== 'map');
  buildView.classList.toggle('hidden', name !== 'build');
  showInventory.setAttribute('aria-pressed', String(name === 'inventory'));
  showMap.setAttribute('aria-pressed', String(name === 'map'));
  showBuild.setAttribute('aria-pressed', String(name === 'build'));
  menu.classList.remove('hidden');
  if (name === 'inventory') {
    renderInventory();
    slots.children[selectedSlot]?.focus();
  } else if (name === 'map') {
    drawMap(mapCanvas, mapBuildings, player.position, yaw);
    showMap.focus();
  } else {
    fillBuildMenu();
    showBuild.focus();
  }
}
function showPause() {
  setBuildMode(null);
  playing = false;
  clearKeys();
  screen = 'pause';
  updateStartScreen();
  overlay.classList.remove('hidden');
}
function resumeGame() {
  openMenu = null;
  menu.classList.add('hidden');
  if (document.pointerLockElement === renderer.domElement) {
    playing = true;
    overlay.classList.add('hidden');
    return;
  }
  try {
    const request = renderer.domElement.requestPointerLock();
    request?.catch(showPause);
  } catch {
    showPause();
  }
}
showInventory.addEventListener('click', () => showMenu('inventory'));
showMap.addEventListener('click', () => showMenu('map'));
showBuild.addEventListener('click', () => showMenu('build'));
resumeButton.addEventListener('click', resumeGame);

function updateWeapon() {
  meleeSwing = null;
  heldKnife.visible = equipped === 'knife';
  heldAxe.visible = equipped === 'axe';
  weaponEl.textContent = t(equipped);
  knifeArm.rotation.set(0, 0, 0);
  knifeArm.position.z = 0;
}
function updateHealth() {
  healthEl.textContent = health;
  healthBar.value = health;
}
function nearbyLoot() {
  const eye = player.position.clone();
  eye.y += 1.3;
  let closest;
  let nearestDistance = 2.1;
  for (const item of lootItems) {
    if (item.taken) continue;
    const point = item.mesh.position;
    const distance = eye.distanceTo(point);
    if (distance >= nearestDistance) continue;
    const direction = point.clone().sub(eye).normalize();
    if (obstacleDistance(lootRay.set(eye, direction)) < distance - .04) continue;
    nearestDistance = distance;
    closest = item;
  }
  return closest;
}
function pickupMessage(type) {
  if (items[type].capacity) return items[type].capacity <= capacity() ? t('largerBag') : '';
  if (type === 'knife' && inventory.includes(type)) return t('hasKnife');
  if (type === 'axe' && inventory.includes(type)) return t('hasAxe');
  return inventory.length >= capacity() ? t('full') : '';
}
function collectLoot(loot) {
  if (pickupMessage(loot.type)) return false;
  if (items[loot.type].capacity) backpack = loot.type;
  else inventory.push(loot.type);
  if (meleeTimings[loot.type]) equip(loot.type);
  loot.taken = true;
  loot.mesh.visible = false;
  return true;
}
function updateWood(amount) {
  wood += amount;
  woodEl.textContent = wood;
}
function setNotice(key, value) {
  noticeEl.textContent = t(key, value);
  noticeUntil = animationTime + 2.5;
}
function createWoodPile(tree) {
  const group = new THREE.Group();
  group.position.set(tree.x, tree.y, tree.z);
  for (const [x, y] of [[-.27, .13], [.25, .13], [0, .39]]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(.13, .15, .8, 8), furnitureWood);
    log.rotation.x = Math.PI / 2;
    log.position.set(x, y, 0);
    group.add(log);
  }
  group.position.z += .66;
  scene.add(group);
  logPiles.push(group);
}
function nearbyWood() {
  return logPiles.find(pile => player.position.distanceTo(pile.position) < 2.35 &&
    clearMeleePath(player.position, pile.position));
}
function nearbyDoor() {
  return [...houses, ...builtDoors].find(h => Math.abs(player.position.y - (h.base || 0)) < .85 &&
    Math.hypot(player.position.x - h.front, player.position.z - h.z) < 2.2);
}
function interact() {
  const door = nearbyDoor();
  if (door) {
    const open = !door.open;
    setDoor(door, open);
    if (touchesDoor(door, player.position) ||
        zombies.some(({ mesh }) => touchesDoor(door, mesh.position))) setDoor(door, !open);
    return;
  }
  const pile = nearbyWood();
  if (pile) {
    removeGeometryGroup(pile);
    logPiles.splice(logPiles.indexOf(pile), 1);
    updateWood(3);
    setNotice('woodCollected');
    return;
  }
  const loot = nearbyLoot();
  if (loot) collectLoot(loot);
}
function removeGeometryGroup(group) {
  scene.remove(group);
  group.traverse(mesh => mesh.geometry?.dispose());
}
function setBuildMode(type) {
  if (!type) {
    buildMode = null;
    buildGhost.visible = false;
    return;
  }
  for (const mesh of [...buildGhost.children]) {
    mesh.geometry.dispose();
    buildGhost.remove(mesh);
  }
  buildMode = type;
  buildRotation = 0;
  meleeSwing = null;
  buildMesh(buildGhost, type, ghostMaterial);
  buildGhost.visible = true;
}
function tileKey(type, column, row) {
  return type + ':' + column + ':' + row;
}
function edgeKey(column, row, edge) {
  const [dx, dz] = buildDirections[edge];
  return tileKey(dx ? 'vertical' : 'horizontal', column + Number(dx > 0), row + Number(dz > 0));
}
function roofHeight(column, row) {
  const edges = buildDirections.map((_, edge) => structures.get(edgeKey(column, row, edge)));
  for (const side of [0, 1]) {
    const a = edges[side], b = edges[side + 2];
    if (a && b && Math.abs(a.base - b.base) < .24) return Math.max(a.base, b.base) + WALL_HEIGHT;
  }
  return null;
}
function buildSite(type) {
  const tile = BUILD_TILE;
  const column = Math.floor((player.position.x - Math.sin(yaw) * 4.1) / tile);
  const row = Math.floor((player.position.z - Math.cos(yaw) * 4.1) / tile);
  const cx = (column + .5) * tile, cz = (row + .5) * tile;
  const offsetX = player.position.x - cx, offsetZ = player.position.z - cz;
  const nearEdge = Math.abs(offsetX) > Math.abs(offsetZ) ? (offsetX > 0 ? 1 : 3) : (offsetZ > 0 ? 2 : 0);
  const edge = (nearEdge + buildRotation) % 4;
  const [dx, dz] = buildDirections[edge];
  const isWall = type === 'wall' || type === 'doorway';
  const x = isWall ? cx + dx * tile / 2 : cx;
  const z = isWall ? cz + dz * tile / 2 : cz;
  const key = isWall ? edgeKey(column, row, edge) : tileKey(type, column, row);
  const heights = [elevation(cx, cz)];
  for (const ox of [-tile / 2, tile / 2]) for (const oz of [-tile / 2, tile / 2]) {
    heights.push(elevation(cx + ox, cz + oz));
  }
  const base = Math.max(...heights);
  const roof = type === 'roof' ? roofHeight(column, row) : null;
  const y = type === 'roof' ? roof ?? base + WALL_HEIGHT : base;
  const rotation = isWall ? edge * -Math.PI / 2 : 0;
  const margin = tile / 2 + .15;
  const villageHouse = mapBuildings.some(h => !h.built && Math.abs(h.x - cx) < h.width / 2 + margin &&
    Math.abs(h.z - cz) < h.depth / 2 + margin);
  const road = roads.some(({ width, points }) =>
    points.some(([rx, rz]) => Math.hypot(rx - cx, rz - cz) < width / 2 + margin));
  const tree = forest.treesNear(cx, cz, margin * Math.SQRT2).some(tree =>
    tree.hits < 3 && Math.abs(tree.x - cx) < margin && Math.abs(tree.z - cz) < margin);
  const occupied = isWall && [player, ...zombies.map(zombie => zombie.mesh)].some(({ position }) =>
    Math.abs(position.x - x) < (dx ? .53 : margin) && Math.abs(position.z - z) < (dz ? .53 : margin));
  let issue = '';
  if (structures.has(key) || villageHouse || road || tree || occupied ||
      Math.abs(cx) + margin > worldLimit || Math.abs(cz) + margin > worldLimit ||
      base - Math.min(...heights) > .4) issue = 'buildBlocked';
  else if (type === 'roof' && roof === null) issue = 'unsupportedRoof';
  return { type, key, x, z, y, base, rotation, issue };
}
function tryBuild() {
  const site = buildSite(buildMode);
  const cost = buildPieces[buildMode].cost;
  if (wood < cost || site.issue) return false;
  createStructure(site);
  updateWood(-cost);
  setNotice('partPlaced', t(buildMode));
  return true;
}
function createPopulation() {
  const sites = [];
  const areas = [
    ...houses.map(({ x, z }) => [x, z, 11]),
    [-228, -197, 15], [-69, -118, 13], [195, -103, 16], [-199, 59, 15],
    [61, 99, 15], [202, 210, 17], [7, -234, 11], [-76, 226, 12],
  ];
  for (const [cx, cz, count] of areas) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 9 + Math.random() * 29;
      const x = cx + Math.sin(angle) * radius;
      const z = cz + Math.cos(angle) * radius;
      if (Math.abs(x) >= worldLimit || Math.abs(z) >= worldLimit || blocked(x, z, .75)) continue;
      sites.push({ x, z, phase: angle, active: false, dead: false });
    }
  }
  return sites;
}
const population = createPopulation();
function updatePopulation() {
  for (let i = zombies.length - 1; i >= 0; i--) {
    const zombie = zombies[i];
    if (!zombie.site || zombie.mesh.position.distanceToSquared(player.position) < 92 ** 2) continue;
    zombie.site.active = false;
    removeZombieMesh(zombie.mesh);
    zombies.splice(i, 1);
  }
  if (zombies.length >= 32) return;
  const nearby = [];
  for (const site of population) {
    if (site.dead || site.active) continue;
    const distance = Math.hypot(player.position.x - site.x, player.position.z - site.z);
    if (distance > 18 && distance < 77 && !blocked(site.x, site.z)) nearby.push({ site, distance });
  }
  nearby.sort((a, b) => a.distance - b.distance);
  for (const { site } of nearby.slice(0, Math.min(5, 32 - zombies.length))) {
    const mesh = person(true);
    mesh.position.set(site.x, elevation(site.x, site.z), site.z);
    site.active = true;
    zombies.push({ mesh, site, hp: 2, biteTime: 0, nextBite: 0, speed: 1.05 + Math.random() * .64 });
  }
}
function removeZombieMesh(mesh) {
  scene.remove(mesh);
  mesh.traverse(part => {
    if (!part.isMesh) return;
    part.geometry.dispose();
    part.material.dispose();
  });
}
const spawnPoints = roads.flatMap(road => road.points.filter(([x, z], index) =>
  index % 3 === 0 && Math.abs(x) < worldLimit - 25 && Math.abs(z) < worldLimit - 25 &&
  !blocked(x, z, 1) && houses.some(house => Math.hypot(house.x - x, house.z - z) < 52)
));
let lastSpawn;
function placePlayer() {
  let spawn = spawnPoints[Math.floor(Math.random() * spawnPoints.length)] || [0, 0];
  if (spawn === lastSpawn && spawnPoints.length > 1) {
    spawn = spawnPoints[(spawnPoints.indexOf(spawn) + 1) % spawnPoints.length];
  }
  lastSpawn = spawn;
  const [x, z] = spawn;
  player.position.set(x, elevation(x, z), z);
  const nearest = houses.reduce((best, house) => Math.hypot(x - house.x, z - house.z) <
    Math.hypot(x - best.x, z - best.z) ? house : best);
  yaw = Math.atan2(x - nearest.x, z - nearest.z);
  player.rotation.y = yaw;
  pitch = .16;
}
function reset() {
  for (const { mesh } of [...zombies, ...corpses]) removeZombieMesh(mesh);
  zombies.length = 0;
  corpses.length = 0;
  for (const site of population) { site.active = false; site.dead = false; }
  for (const structure of structures.values()) {
    removeGeometryGroup(structure.group);
    if (structure.marker) mapBuildings.splice(mapBuildings.indexOf(structure.marker), 1);
    for (const bounds of structure.bounds) walls.splice(walls.indexOf(bounds), 1);
  }
  structures.clear();
  builtDoors.length = 0;
  for (const pile of logPiles) removeGeometryGroup(pile);
  logPiles.length = 0;
  forest.resetTrees();
  setBuildMode(null);
  updateWood(-wood);
  noticeEl.textContent = '';
  placePlayer();
  health = MAX_HEALTH; score = 0; wave = 1; populationTick = 0;
  lastBite = -Infinity;
  biteFlash.style.opacity = 0;
  backpack = null;
  inventory.splice(0, inventory.length, 'gun');
  selectedSlot = 0;
  inventoryMessage = '';
  equip('gun');
  for (const item of lootItems) { item.taken = false; item.mesh.visible = true; }
  for (const house of houses) setDoor(house, false);
  updateHealth();
  scoreEl.textContent = score; waveEl.textContent = wave;
}
document.querySelector('#start').addEventListener('click', () => {
  if (health <= 0) reset();
  resumeGame();
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === renderer.domElement && !openMenu) {
    playing = true;
    overlay.classList.add('hidden');
  } else if (playing) {
    showPause();
  }
});
document.addEventListener('pointerlockerror', () => {
  if (!openMenu && health > 0) showPause();
});
document.addEventListener('mousemove', event => {
  if (!playing || document.pointerLockElement !== renderer.domElement) return;
  yaw -= event.movementX * .0025;
  pitch = THREE.MathUtils.clamp(pitch + event.movementY * .0025, -Math.PI / 2 + .025, Math.PI / 2 - .025);
});
document.addEventListener('keydown', event => {
  if ((playing || openMenu) && (event.code === 'Tab' || event.code === 'KeyM' || event.code === 'KeyB')) {
    event.preventDefault();
    if (event.repeat) return;
    const name = { Tab: 'inventory', KeyM: 'map', KeyB: 'build' }[event.code];
    if (openMenu === name) resumeGame();
    else showMenu(name);
    return;
  }
  if (openMenu && event.code === 'Escape') {
    openMenu = null;
    menu.classList.add('hidden');
    showPause();
    return;
  }
  if (openMenu === 'inventory' && event.code.startsWith('Arrow')) {
    event.preventDefault();
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.code];
    selectSlot(THREE.MathUtils.clamp(selectedSlot + step, 0, inventory.length - 1));
    return;
  }
  if (!playing) return;
  keys[event.code] = true;
  if (event.repeat) return;
  if (event.code === 'KeyE') interact();
  if (event.code === 'Digit1') equip('gun');
  if (event.code === 'Digit2') equip('knife');
  if (event.code === 'Digit3') equip('axe');
  if (buildMode && event.code === 'KeyR') buildRotation = (buildRotation + 1) % 4;
  if (buildMode && event.code === 'KeyX') setBuildMode(null);
});
document.addEventListener('keyup', event => { keys[event.code] = false; });
window.addEventListener('blur', clearKeys);
const raycaster = new THREE.Raycaster();
document.addEventListener('mousedown', event => {
  if (event.button !== 0 || !playing || document.pointerLockElement !== renderer.domElement) return;
  if (buildMode) {
    tryBuild();
    return;
  }
  if (meleeTimings[equipped]) {
    if (meleeSwing === null) meleeSwing = 0;
    return;
  }
  if (performance.now() - lastShot < 180) return;
  lastShot = performance.now();
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObjects(zombies.map(z => z.mesh), true);
  if (hits.length && hits[0].distance < obstacleDistance(raycaster.ray)) {
    const zombie = zombies.find(z => hits[0].object === z.mesh || z.mesh.getObjectById(hits[0].object.id));
    if (zombie) damageZombie(zombie, 1);
  }
});
function clearMeleePath(from, to) {
  const steps = Math.ceil(from.distanceTo(to) / .2);
  for (let i = 1; i < steps; i++) {
    if (blocked(THREE.MathUtils.lerp(from.x, to.x, i / steps), THREE.MathUtils.lerp(from.z, to.z, i / steps),
        .22, THREE.MathUtils.lerp(from.y, to.y, i / steps))) return false;
  }
  return true;
}

const obstacleHit = new THREE.Vector3();
const lootRay = new THREE.Ray();
function obstacleDistance(ray) {
  let distance = Infinity;
  for (const wall of walls) {
    if (ray.intersectBox(wall, obstacleHit)) distance = Math.min(distance, ray.origin.distanceTo(obstacleHit));
  }
  return distance;
}
function zombieTarget(forward) {
  let target;
  let nearestDistance = 2.2;
  for (const zombie of zombies) {
    const offset = zombie.mesh.position.clone().sub(player.position);
    if (Math.abs(offset.y) > 1.05) continue;
    offset.y = 0;
    const distance = offset.length();
    if (distance < nearestDistance && offset.dot(forward) > distance * .78 &&
        clearMeleePath(player.position, zombie.mesh.position)) {
      target = zombie;
      nearestDistance = distance;
    }
  }
  return target;
}
function treeTarget(forward) {
  let target;
  let nearest = 2.65;
  const { x, y, z } = player.position;
  for (const tree of forest.treesNear(x, z, nearest)) {
    if (tree.hits >= 3) continue;
    const dx = tree.x - x, dz = tree.z - z;
    const distance = Math.hypot(dx, dz);
    if (distance >= nearest || dx * forward.x + dz * forward.z < distance * .72) continue;
    const eye = new THREE.Vector3(x, y + 1.15, z);
    const line = new THREE.Vector3(dx, tree.y - y, dz).normalize();
    if (obstacleDistance(lootRay.set(eye, line)) < distance) continue;
    nearest = distance;
    target = tree;
  }
  return target;
}
function meleeTarget(forward) {
  const zombie = zombieTarget(forward);
  const tree = equipped === 'axe' ? treeTarget(forward) : null;
  if (!tree) return zombie;
  const treeDistance = Math.hypot(tree.x - player.position.x, tree.z - player.position.z);
  return zombie && zombie.mesh.position.distanceTo(player.position) < treeDistance ? zombie : { tree };
}
function updateMelee(dt, forward) {
  const timing = meleeTimings[equipped];
  if (!timing) return;
  const axe = equipped === 'axe';
  if (meleeSwing === null) {
    knifeArm.rotation.set(axe ? .24 : 1.05, 0, -.15);
    knifeArm.position.z = .04;
    return;
  }
  const previous = meleeSwing;
  if (previous === 0) {
    const target = meleeTarget(forward);
    const point = target?.mesh?.position || (target?.tree && new THREE.Vector3(target.tree.x, target.tree.y, target.tree.z));
    if (point) {
      const offset = point.clone().sub(player.position).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw);
      meleeAim = Math.atan2(-(offset.x - knifeArm.position.x), -offset.z);
    } else {
      meleeAim = -.12;
    }
  }
  meleeSwing += dt;
  const { impact, duration } = timing;
  const reach = meleeSwing <= impact
    ? THREE.MathUtils.smoothstep(meleeSwing, .045, impact)
    : 1 - THREE.MathUtils.smoothstep(meleeSwing, impact + .04, duration);
  const windup = axe ? Math.sin(Math.PI * THREE.MathUtils.clamp(meleeSwing / impact, 0, 1)) : 0;
  knifeArm.rotation.set((axe ? .24 + reach * 1.6 : 1.05 + reach * .52) - windup * .9,
    meleeAim * reach, -.15 * (1 - reach) - windup * .26);
  knifeArm.position.z = THREE.MathUtils.lerp(.07, -.36, reach);
  if (previous < impact && meleeSwing >= impact) {
    const target = meleeTarget(forward);
    if (target?.tree) {
      if (forest.cutTree(target.tree)) createWoodPile(target.tree);
    } else if (target) {
      damageZombie(target, 2);
    }
  }
  if (meleeSwing >= duration) meleeSwing = null;
}

function damageZombie(zombie, damage) {
  zombie.hp -= damage;
  if (zombie.hp > 0) return;
  zombies.splice(zombies.indexOf(zombie), 1);
  if (zombie.site) { zombie.site.dead = true; zombie.site.active = false; }
  const { mesh } = zombie;
  mesh.rotation.reorder('YXZ');
  corpses.push({ mesh, age: 0, startLean: mesh.rotation.x, side: Math.random() < .5 ? -1 : 1 });
  if (corpses.length > 12) removeZombieMesh(corpses.shift().mesh);
  score += 10;
  scoreEl.textContent = score;
  wave = 1 + Math.floor(score / 100);
  waveEl.textContent = wave;
}
function updateCorpses(dt) {
  for (let i = corpses.length - 1; i >= 0; i--) {
    const corpse = corpses[i];
    corpse.age += dt;
    if (corpse.age >= 9) {
      removeZombieMesh(corpse.mesh);
      corpses.splice(i, 1);
      continue;
    }
    const fall = Math.min(corpse.age / FALL_DURATION, 1);
    const drop = fall * fall;
    const { mesh } = corpse;
    mesh.rotation.x = THREE.MathUtils.lerp(corpse.startLean, -Math.PI / 2, drop);
    mesh.rotation.z = corpse.side * Math.sin(fall * Math.PI) * .12;
    mesh.position.y = elevation(mesh.position.x, mesh.position.z) + drop * .25 - THREE.MathUtils.smoothstep(corpse.age, 8, 9) * .75;
    mesh.userData.arms[0].rotation.x = -1.1 * (1 - fall);
    mesh.userData.arms[1].rotation.x = -1.1 * (1 - fall);
    mesh.userData.limbs[0].rotation.x = -Math.sin(fall * Math.PI) * .65;
    mesh.userData.limbs[1].rotation.x = -Math.sin(fall * Math.PI) * .33;
  }
}

function bitePlayer() {
  lastBite = animationTime;
  health = Math.max(0, health - BITE_DAMAGE);
  updateHealth();
  if (health > 0) return;

  playing = false;
  document.exitPointerLock();
  setBuildMode(null);
  screen = 'death';
  updateStartScreen();
  overlay.classList.remove('hidden');
}
const clock = new THREE.Timer();
const cameraRay = new THREE.Ray();
const lookDirection = new THREE.Vector3();
const groundProbe = new THREE.Vector3();
const cameraAim = new THREE.Vector3();
let needsRender = true;
function update(timestamp) {
  requestAnimationFrame(update);
  clock.update(timestamp);
  const dt = Math.min(clock.getDelta(), .05);
  if (!playing && !needsRender) return;
  needsRender = false;
  if (playing) {
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const movement = new THREE.Vector3();
    if (keys.KeyW) movement.add(forward);
    if (keys.KeyS) movement.sub(forward);
    if (keys.KeyD) movement.add(right);
    if (keys.KeyA) movement.sub(right);
    animationTime += dt;
    animatePerson(player, movement.lengthSq() > 0, animationTime);
    if (movement.lengthSq()) {
      movement.normalize();
      const step = movement.multiplyScalar((keys.ShiftLeft ? 7 : 4.5) * dt);
      moveOnGround(player.position, step);
    }
    player.rotation.y = yaw;
    updateMelee(dt, forward);
    if (noticeUntil < animationTime) noticeEl.textContent = '';
    updateCorpses(dt);
    biteFlash.style.opacity = Math.max(0, 1 - (animationTime - lastBite) / .35);
    houseLamp.intensity = 0;
    for (const house of houses) {
      const dx = Math.abs(player.position.x - house.x);
      const dz = Math.abs(player.position.z - house.z);
      house.decor.visible = dx < 27 && dz < 27;
      house.upper.visible = dx < 27 && dz < 27;
      house.roof.visible = !(dx < 4.3 && dz < 4.3);
      if (!house.roof.visible) {
        houseLamp.position.set(house.x, (player.position.y > STOREY - .1 ? STOREY : 0) + 2.4, house.z);
        houseLamp.intensity = 19;
      }
    }
    if (buildMode) {
      const { x, z, y, rotation, issue } = buildSite(buildMode);
      const cost = buildPieces[buildMode].cost;
      buildGhost.position.set(x, y, z);
      buildGhost.rotation.y = rotation;
      ghostMaterial.color.setHex(!issue && wood >= cost ? 0xbce98c : 0xf78770);
      interaction.textContent = wood < cost ? t('woodCost', cost) : t(issue || 'buildReady');
    } else {
      const nearDoor = nearbyDoor();
      const pile = nearbyWood();
      const nearLoot = nearbyLoot();
      const tree = equipped === 'axe' && treeTarget(forward);
      interaction.textContent = nearDoor ? 'E · ' + t(nearDoor.open ? 'closeDoor' : 'openDoor')
        : pile ? 'E · ' + t('woodPickup')
        : nearLoot ? (pickupMessage(nearLoot.type) || 'E · ' + t('take', t(nearLoot.type)))
        : tree ? t('treeProgress', tree.hits) : '';
    }
    populationTick -= dt;
    if (populationTick <= 0) {
      updatePopulation();
      populationTick = .55;
    }
    for (const zombie of zombies) {
      const { mesh, site } = zombie;
      const direction = player.position.clone().sub(mesh.position);
      direction.y = 0;
      const distance = direction.length();
      const canReachPlayer = Math.abs(mesh.position.y - player.position.y) < .95;
      const chasing = distance < Math.min(30, 22 + wave) || zombie.biteTime > 0;
      if (!chasing && site) {
        const angle = animationTime * .17 + site.phase;
        direction.set(site.x + Math.cos(angle) * 6 - mesh.position.x, 0,
          site.z + Math.sin(angle) * 6 - mesh.position.z);
      }
      const moving = direction.lengthSq() > (chasing ? 1.15 ** 2 : .8 ** 2) && zombie.biteTime <= 0;
      if (direction.lengthSq() > .001) mesh.lookAt(mesh.position.x + direction.x, mesh.position.y, mesh.position.z + direction.z);
      if (moving) moveOnGround(mesh.position, direction.normalize().multiplyScalar(zombie.speed * dt * (chasing ? 1 : .35)));
      animatePerson(mesh, moving, animationTime + zombie.speed, true);
      if (zombie.biteTime > 0) {
        zombie.biteTime -= dt;
        const lunge = Math.sin((1 - Math.max(0, zombie.biteTime) / BITE_WINDUP) * Math.PI / 2);
        zombie.mesh.rotateX(lunge * .38);
        if (zombie.biteTime <= 0) {
          zombie.nextBite = animationTime + 1;
          if (canReachPlayer && distance < BITE_RANGE && animationTime - lastBite >= .4 &&
              clearMeleePath(zombie.mesh.position, player.position)) {
            bitePlayer();
            if (!playing) break;
          }
        }
      } else if (canReachPlayer && distance < BITE_RANGE && animationTime >= zombie.nextBite &&
                 clearMeleePath(zombie.mesh.position, player.position)) {
        zombie.biteTime = BITE_WINDUP;
      }
    }
  }
  const pivot = cameraRay.origin.copy(player.position);
  pivot.y += 1.54;
  const flat = Math.cos(pitch);
  lookDirection.set(-Math.sin(yaw) * flat, -Math.sin(pitch), -Math.cos(yaw) * flat);
  camera.position.copy(pivot).addScaledVector(lookDirection, -4.65);
  camera.position.x += Math.cos(yaw) * .85;
  camera.position.z -= Math.sin(yaw) * .85;
  cameraRay.direction.subVectors(camera.position, pivot);
  const cameraLength = cameraRay.direction.length();
  cameraRay.direction.divideScalar(cameraLength);
  const limit = Math.max(.06, Math.min(cameraLength, obstacleDistance(cameraRay) - .22));
  cameraRay.at(limit, camera.position);
  for (let distance = .3; distance < limit; distance += .22) {
    cameraRay.at(distance, groundProbe);
    if (groundProbe.y < elevation(groundProbe.x, groundProbe.z) + .26) {
      cameraRay.at(Math.max(.06, distance - .22), camera.position);
      break;
    }
  }
  camera.position.y = Math.max(camera.position.y, elevation(camera.position.x, camera.position.z) + .26);
  camera.lookAt(cameraAim.copy(camera.position).add(lookDirection));
  sky.position.copy(camera.position);
  forest.updateDetail(camera.position);
  sun.target.position.copy(player.position);
  sun.position.copy(player.position).add(sunOffset);
  renderer.render(scene, camera);
}
window.addEventListener('resize', () => {
  needsRender = true;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  updateRenderScale();
  renderer.setSize(innerWidth, innerHeight);
});
placePlayer();
updateWood(0);
update();
