import { createCarAudio } from './car-audio.js';
import { createLighting } from './lighting.js';
import { createCar, driveCar, carClear } from './car.js';
import { account, startSaving } from './profile.mjs';
import { welcome, initialIdentity, progress } from './welcome.js';
import { loadSurvivor, dress, positionPack, release } from './survivors.js';
import { captureWorld, restoreWorld } from './world-save.mjs';
import { annexAt, salvageChest, strikeDoor, facingDoor, interiorSite, fitsRoom, campCovers, restAtCamp } from './interiors.mjs';
import { randomFor, worldSeed } from './generation.mjs';
import { clinicStairs, clinicEntrance, ground as clinicGround, rise as clinicRise, inHospital } from './hospital.js';
import { createDevTools } from './dev-tools.js';
import { rockBarrier } from './valleys.mjs';
import { visits } from './terrain-regions.mjs';
import { appearance } from './infected-kit.js';
import { workshopVisits, workshopFloor, addWorkshop, addGarages, workshop, garages, bays } from './workshop-site.js';
import { addFarm, addFarmCellars, updateFarmDetails, farmBasement, farmInside, farmFloor, farmSteps, farmVisits } from './farm-homes.js';
import { atCliff, creekDepth, creekX, falls, ledges, riverZ, waterLevel } from './creek.js';
import { addMetro, metroAction, metroFloor, metroStair, platformOffset, platformY, showPlatform, stations, underground } from './metro.js';
import { siteInfected } from './site-characters.js';
import { addSites, hospital, forestFarms, bunker as bunkerRoom, bunkerAction, inBunker, insideSites, loadingHeight, tours, useBunker } from './sites.js';
import { addOutpost, insideOutpost, fitModel, selectedUrl } from './selected-models.js';
import { addShelters, cellarAt, shelters, shelterFloor, stairwell } from './shelters.js';
import { createMinimap } from './minimap.js';
import { streamModel, updateModels } from './streaming.js';
import farmUrl from './unity/Assets/VillageModels/AbandonedFarm.glb?url';
import barrowUrl from './unity/Assets/VillageModels/Wheelbarrow.glb?url';
import { loadGrove } from './woodland.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createWorldMap, mapRegions } from './field-menu.js';
import { items, itemImage } from './item-catalog.js';
import { createInventory, pageSize } from './inventory.mjs';
import { createInventoryPanel } from './inventory-panel.js';
import { applyLanguage, t } from './language.js';
import { addCharacterModel, alignHeldTool, liftFeet, loadCharacterKit, playCharacterClip, poseMovement, poseHeldTool, reachHandle, sampleCharacterPose, updateCharacterModel, updateInfectedDetail } from './character-models.js';
import { driveQuad, marshstalker, marshStop, parkVehicle } from './vehicles.js';
import { batchVillageParts, loadVillageModels, loadVillageTextures, streamExterior, makeVillageModel, villagePart, villageSurface } from './village-models.js';
import { advanceVitals, canConsume, consume, freshVitals } from './survival.js';
import { createSupply, poseSupply } from './survivor-props.js';
import { fieldTools, loadSupplies, lootModel } from './supplies.js';
import { addApartment } from './apartment.js';
import { precinct, insidePrecinct } from './police.js';
import { addCity } from './city.js';
import { onBridge, city, woods, clearings, inCity, addLandscape, elevation, farmSite, houseLots, insideFarm, marketSquare, roads, ruinLots, surface, towns, worldLimit } from './landscape.js';

const scene = new THREE.Scene();
let survivor = initialIdentity(account);
const characterKitLoading = loadCharacterKit(false, loadSurvivor(survivor.id));
const villageLoading = Promise.all([loadVillageModels(), loadVillageTextures()]);
scene.background = new THREE.Color(0xc9c2a9);
scene.fog = new THREE.FogExp2(0xc9c2a9, .0042);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .1, 540);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.localClippingEnabled = true;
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
const daylight = new THREE.HemisphereLight(0xc2d5eb, 0x68674e, 1.73);
scene.add(daylight);
const sun = new THREE.DirectionalLight(0xffd4a0, 2.25);

sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.normalBias = .045;
sun.shadow.bias = -.00015;
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35 });
scene.add(sun, sun.target);
const lighting = createLighting(scene, camera, daylight, sun);
const sky = lighting.sky;
const mat = color => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
const exportingVillage = import.meta.env.DEV && new URLSearchParams(location.search).has('unity-export');
const [assets, grove] = await Promise.all([loadSupplies(), exportingVillage ? null : loadGrove()]);
progress(2, 'Building the villages…');
const forest = addLandscape(scene, assets, grove);
function box(w, h, d, material, x, y, z, parent = scene) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const walls = [];
// Pad buckets for the longest camera ray and for hinged door movement.
const wallCells = new Map();
function nearbyWalls(x, z) {
  return wallCells.get(Math.floor(x / 16) * 1000 + Math.floor(z / 16)) || [];
}
function indexWall(bounds) {
  for (let i = Math.floor((bounds.min.x - 9) / 16); i <= Math.floor((bounds.max.x + 9) / 16); i++) {
    for (let j = Math.floor((bounds.min.z - 9) / 16); j <= Math.floor((bounds.max.z + 9) / 16); j++) {
      const key = i * 1000 + j;
      if (!wallCells.has(key)) wallCells.set(key, []);
      wallCells.get(key).push(bounds);
    }
  }
}
function registerWall(bounds) {
  walls.push(bounds);
  indexWall(bounds);
}
const houses = [];
const distantHomes = new THREE.Group();
scene.add(distantHomes);
const distantWalls = new THREE.BoxGeometry(8, 1, 8);
const distantRoof = new THREE.CylinderGeometry(0, 6.2, 2.5, 4).rotateY(Math.PI / 4);
const mapBuildings = [];
const lootItems = [];
const structures = new Map();
const builtDoors = [];
const campsites = new Set();
const annexes = new Set();
const buildHistory = [];
const chests = [];
let activeChest = null;
const [villageModels, villageTextures] = await villageLoading;
progress(3, 'Building North City…');
const masonry = villageSurface(villageTextures, 'mossy_stone_wall', 2, () => surface('#766c60', 'brick', 3));
const shingles = surface('#4c4840', 'roof', 3);
const tileRoof = villageSurface(villageTextures, 'clay_roof_tiles', 2, () => surface('#705548', 'roof', 3));
const pathGravel = surface('#766953', 'soil', 4);
const doorWood = surface('#654f38');
const trim = mat(0xada08a);
const darkGlass = mat(0x2b3837);
const floorboards = villageSurface(villageTextures, 'brown_planks_07', 2, () => surface('#786451', 'planks', 2));
const furnitureWood = villageSurface(villageTextures, 'brown_planks_07', 1, () => surface('#655140', 'planks'));
const fabric = [mat(0x685043), mat(0x414e45), mat(0x605745)];
const linen = mat(0xaca697);
const ceramic = mat(0xb9af94);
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
// Share the batched timber and hardware across all searchable and built chests.
const chestCapacity = 12;
const chestShell = new THREE.Group();
const chestLid = new THREE.Group();
const blanket = mat(0x536d61);
const iron = new THREE.MeshStandardMaterial({ color: 0x333b38, metalness: .55, roughness: .52 });
box(1.24, .08, .8, doorWood, 0, .04, 0, chestShell);
for (const side of [-1, 1]) {
  for (let i = 0; i < 3; i++) {
    box(1.24, .16, .07, floorboards, 0, .16 + i * .17, side * .365, chestShell);
    box(.07, .16, .66, floorboards, side * .585, .16 + i * .17, 0, chestShell);
  }
  box(.1, .63, .84, iron, side * .47, .315, 0, chestShell);
  box(.1, .16, .86, iron, side * .47, .06, .4, chestLid);
}
box(1.29, .12, .84, furnitureWood, 0, .06, .4, chestLid);
box(.18, .21, .06, clue, 0, -.03, .845, chestLid);
box(.07, .08, .04, iron, 0, -.055, .88, chestLid);
batchFurniture(chestShell);
batchFurniture(chestLid);
function placeChest(x, z, y, contents, rotation = 0, builtGroup) {
  const group = builtGroup || new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotation;
  const lid = chestLid.clone();
  lid.position.set(0, .6, -.4);
  group.add(chestShell.clone(), lid);
  scene.add(group);
  const sideways = Math.abs(Math.sin(rotation)) > .5;
  solidBounds(x, y + .36, z, sideways ? .85 : 1.29, .72, sideways ? 1.29 : .85);
  const chest = { group, lid, initial: contents, contents: [...contents], built: Boolean(builtGroup) };
  chests.push(chest);
  return chest;
}

function placeLoot(type, x, z, y = 1.07, code, length) {
  const mesh = new THREE.Group();
  mesh.position.set(x, y, z);
  const item = { type, mesh, taken: false };
  lootItems.push(item);
  if (code === 'KIT2') {
    item.variant = assets.fieldAxe.clone();
    item.variant.scale.multiplyScalar(.72);
    item.variant.rotation.x = -Math.PI / 2;
    item.variant.position.set(0, .08, .36);
  } else if (code) streamModel(selectedUrl(code), x, z, 38, source => {
    item.variant = fitModel(source, length);
    if (mesh.parent) mesh.clear().add(item.variant);
    return () => {
      item.variant = null;
      if (mesh.parent) mesh.clear().add(lootModel(assets, type));
    };
  });
}
function addCollider(mesh, walkable = false) {
  mesh.updateWorldMatrix(true, false);
  const bounds = new THREE.Box3().setFromObject(mesh);
  bounds.walkable = walkable;
  registerWall(bounds);
  return bounds;
}
function solidBounds(x, y, z, width, height, depth) {
  const half = new THREE.Vector3(width / 2, height / 2, depth / 2);
  const center = new THREE.Vector3(x, y, z);
  registerWall(new THREE.Box3(center.clone().sub(half), center.add(half)));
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
const kitPart = (name, ...placement) => villagePart(villageModels, name, ...placement);
const STOREY = 3.05;
const STAIR_RUN = 4.65;
function addStairs(x, z, side, shell, upper) {
  const center = x + side * 2.58;
  const width = 1.72;
  const start = z - 3.38;
  const end = start + STAIR_RUN;
  const left = center - width / 2, right = center + width / 2;
  kitPart('Stair_Interior_Solid', shell, center, .12, start, Math.PI,
    width / 1.768, (STOREY - .12) / 3.028, STAIR_RUN / 3.89);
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

function house({ x, z, side, lane, loot: contents, layout, district, homeId }) {
  const twoStoreys = layout === 'farmhouse';
  const groundHeight = twoStoreys ? STOREY : layout === 'workshop' ? 3.12 : 3.38;
  const height = twoStoreys ? STOREY + 2.92 : groundHeight;
  const front = x - side * 4;
  const halfOpening = .81;
  const doorHeight = 2.25 * groundHeight / 3.123;
  const shell = new THREE.Group();
  shell.name = layout;
  scene.add(shell);
  const floor = box(8, .12, 8, floorboards, x, .06, z);
  solidBounds(x + side * 4, height / 2, z, .27, height, 8);
  solidBounds(x, height / 2, z - 4, 8, height, .27);
  solidBounds(x, height / 2, z + 4, 8, height, .27);
  for (const end of [-1, 1]) {
    solidBounds(front, height / 2, z + end * (4 + halfOpening) / 2, .27, height, 4 - halfOpening);
  }
  solidBounds(front, (height + doorHeight) / 2, z, .27, height - doorHeight, 2 * halfOpening);

  const roof = new THREE.Group();
  roof.name = `${layout} roof`;
  scene.add(roof);
  streamExterior(homeId, x, z, side, shell, roof);
  const approachLength = Math.max(1, Math.abs(front - lane) - (district ? 1.8 : 2.6));
  const approach = box(approachLength, .028, 1.65, pathGravel, front - side * approachLength / 2, .018, z);
  approach.name = 'House approach';
  const hinge = new THREE.Group();
  const doorScale = 2 * halfOpening / 1.118;
  hinge.position.set(front, .035, z - halfOpening);
  scene.add(hinge);
  const doorId = [4, 8, 1, 2][homeId % 4];
  const door = kitPart('Door_' + doorId + '_Flat', hinge, 0, 0, .046 * doorScale, -Math.PI / 2,
    doorScale, (doorHeight - .04) / 2.127, 1);
  const doorBounds = addCollider(door);

  const decor = new THREE.Group(), upper = new THREE.Group();
  scene.add(decor);
  if (twoStoreys) scene.add(upper);
  const style = fabric[houses.length % fabric.length];
  let tableX = x + side * 1.35, tableZ = z, tableY = 0;
  let stairs;
  if (twoStoreys) {
    stairs = addStairs(x, z, side, shell, upper);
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
    addCollider(kitPart('Prop_Crate', shell, x - side * 3.12, .12, z - 2.94, 0, .73, .62, .73));
    box(2.4, .055, .8, style, x - side * 2.08, .15, z + 1.64, decor);
  } else {
    addTable(decor, tableX, tableZ, 0);
    placeChest(x - side * 2.6, z - 2.94, .12, ['salvage', homeId % 2 ? 'bandage' : 'water']);
    addBed(decor, x + side * 2.55, z - 2.45, 0, style);
    addCabinet(decor, x + side * 3.43, z + 2.14, 0);
    box(3.2, .035, 2.55, style, x - side * .25, .14, z + .34, decor);
    addCollider(box(2, .56, .95, style, x - side * .75, .42, z + 2.85, decor));
    box(2, .5, .22, style, x - side * .75, .79, z + 3.22, decor);
  }
  const tableGroup = twoStoreys ? upper : decor;
  box(.22, .24, .22, clue, tableX + side * .55, tableY + 1.13, tableZ - .31, tableGroup);
  batchVillageParts(shell);
  batchFurniture(decor);
  if (twoStoreys) batchFurniture(upper);
  contents.forEach((type, i) =>
    placeLoot(type, tableX + (i - (contents.length - 1) / 2) * .55, tableZ, tableY + 1.07));
  const ration = ['water', 'bread', 'milk', 'apple', 'soda', 'chocolate'][houses.length % 6];
  placeLoot(ration, tableX - side * .59, tableZ + .2, tableY + 1.07);
  const proxy = new THREE.Group();
  const facade = new THREE.Mesh(distantWalls, masonry);
  facade.scale.y = height;
  facade.position.set(x, height / 2, z);
  const cap = new THREE.Mesh(distantRoof, tileRoof);
  cap.position.set(x, height + 1.25, z);
  proxy.add(facade, cap);
  proxy.visible = false;
  distantHomes.add(proxy);
  houses.push({ x, z, front, side, hinge, roof, decor, upper, stairs, doorBounds, door, open: false, layout,
    proxy, roofReady: () => roof.children.length > 0, details: [shell, hinge, approach, floor] });
  mapBuildings.push({ x, z, width: 8, depth: 8, enterable: true });
}
const farmContext = { solidBounds, box, floorboards, furnitureWood, batchFurniture, mapBuildings, placeChest, placeLoot, masonry, clue };
for (const lot of houseLots) {
  if (!lot.model) house(lot);
  else if (!exportingVillage) addFarm(scene, lot, farmContext);
  else if (lot.homeId !== undefined) house(lot);
}
if (!exportingVillage) addFarmCellars(scene, farmContext);

const localScenery = [];
for (const [i, [x, z, type]] of ruinLots.entries()) {
  const side = x < 0 ? -1 : 1;
  if (!exportingVillage) addFarm(scene, { x, z, side, model: 'F4', homeId: i, loot: [type, 'salvage'] }, farmContext);
}

const cobbles = new THREE.TextureLoader().load('./catalog/world/RD11.webp');
cobbles.colorSpace = THREE.SRGBColorSpace;
cobbles.wrapS = cobbles.wrapT = THREE.RepeatWrapping;
cobbles.repeat.set(5, 3);
cobbles.anisotropy = 4;
const squarePaving = new THREE.MeshStandardMaterial({ map: cobbles, roughness: .94 });
function villageSquare({ x, z, width, depth, style }) {
  const group = new THREE.Group();
  group.name = 'Village square';
  localScenery.push(group);
  group.position.set(x, elevation(x, z), z);
  scene.add(group);
  box(width, .075, depth, squarePaving, 0, .04, 0, group);
  for (let course = 0; course < 3; course++) {
    for (let i = 0; i < 10; i++) {
      const angle = (i + course * .5) / 10 * Math.PI * 2;
      const stone = box(.72, .28, .29, masonry,
        Math.sin(angle) * 1.05, .18 + course * .275, Math.cos(angle) * 1.05, group);
      stone.rotation.y = angle;
    }
  }
  const well = box(1.58, .18, 1.58, darkGlass, 0, .14, 0, group);
  addCollider(well);
  for (const side of [-1, 1]) box(.19, 2.15, .19, furnitureWood, side * 1.06, 1.2, 0, group);
  const wellRoof = new THREE.Group();
  group.add(wellRoof);
  gabledRoof(0, 0, 2.7, 2, 2.27, wellRoof, tileRoof, floorboards);
  if (style === 'mill') {
    for (const side of [-1, 1]) {
      addCollider(kitPart('Prop_Crate', group, side * 3.65, .1, 0, .12, 1.2, 1, 1.2));
      for (let i = 0; i < 5; i++) {
        const timber = new THREE.Mesh(new THREE.CylinderGeometry(.21, .24, 3.3, 9), doorWood);
        timber.position.set(side * 3.65 + (i % 3 - 1) * .45, .33 + Math.floor(i / 3) * .4, 2);
        timber.rotation.z = Math.PI / 2;
        group.add(timber);
      }
      solidBounds(x + side * 3.65, group.position.y + .5, z + 2, 3.7, .9, .57);
    }
  }
  const stands = style === 'mill' ? [] : style === 'upland' ? [[-4.3, 2.2]] : [[4.5, -2.3], [-4.3, 2.2]];
  for (const [px, pz] of stands) {
    for (const side of [-1, 1]) for (const end of [-1, 1])
      box(.13, 2.2, .13, doorWood, px + side * 1.15, 1.12, pz + end * .72, group);
    const canopy = box(2.7, .11, 1.98, fabric[style === 'upland' ? 0 : 2], px, 2.19, pz, group);
    canopy.rotation.x = -.11;
    addCollider(box(2.14, .16, .96, floorboards, px, .88, pz, group));
    for (let i = 0; i < 3; i++) box(.36, .25, .38, furnitureWood, px - .7 + i * .62, 1.06, pz, group);
  }
  batchVillageParts(group);
}
villageSquare(marketSquare);
for (const town of towns) villageSquare({ style: town.style, x: town.x + 13, z: town.z + 6, width: 13, depth: 7 });

function placeVillageProp(name, x, z, width, rotation) {
  if (name === 'Wheelbarrow') {
    streamModel(barrowUrl, x, z, 62, source => {
      const model = makeVillageModel(new Map([[name, source]]), name, width, rotation);
      model.position.set(x, elevation(x, z), z);
      scene.add(model);
      return () => scene.remove(model);
    });
    solidBounds(x, elevation(x, z) + .37, z, 1, .74, 1.2);
    return;
  }
  const group = makeVillageModel(villageModels, name, width, rotation);
  group.position.set(x, elevation(x, z), z);
  scene.add(group);
  addCollider(group);
}

placeVillageProp('Wheelbarrow', 13.5, -7.1, 1.5, .74);
placeVillageProp('Wheelbarrow', -24.4, 34.4, 1.5, -1.13);

function addAbandonedFarm() {
  const { x, z, scale } = farmSite;
  const farm = new THREE.Group();
  farm.name = 'Abandoned Farm';
  farm.position.set(x, elevation(x, z), z);
  farm.rotation.y = Math.PI;
  farm.scale.setScalar(scale);
  scene.add(farm);
  streamModel(farmUrl, x, z, 145, model => {
    model.traverse(mesh => {
      if (mesh.isMesh) mesh.receiveShadow = mesh.castShadow = true;
    });
    farm.add(model);
    return () => farm.remove(model);
  });

  function obstacle(minX, maxX, minZ, maxZ, height) {
    solidBounds(x - (minX + maxX) * scale / 2, farm.position.y + height * scale / 2,
      z - (minZ + maxZ) * scale / 2, (maxX - minX) * scale, height * scale, (maxZ - minZ) * scale);
  }
  for (const [minX, maxX, minZ, maxZ, height] of [
    [-7.2, -6.8, -22.15, .18, 5],
    [6.8, 7.2, -22.15, .18, 5],
    [-7.15, 7.15, -22.2, -21.8, 5],
    [-7.15, -2.8, -.24, .24, 5],
    [2.8, 7.15, -.24, .24, 5],
    [-7, -3, -18.22, -17.94, 4],
    [-3.17, -2.83, -22, -18, 4],
    [-3.47, -3.15, -15.95, -1.88, 1.32],
    [3.25, 3.58, -22, -.1, 1.32],
    [-4.74, -3.2, -18.9, -18.3, .85],
    [-.92, 1.11, -21.3, -18.7, .85],
    [3.8, 5.8, .15, 1.4, 2.2],
    [18.5, 22.95, 1.85, 6.45, 3.15],
    [19.85, 20.18, -15, -1.05, 1.3],
    [7.05, 20, -15.19, -14.88, 1.3],
    [11.14, 19.95, -1.21, -.86, 1.3],
  ]) obstacle(minX, maxX, minZ, maxZ, height);
  // The two barn doors are propped open at different angles.
  for (const [x1, z1, x2, z2] of [[-2.8, 0, -.49, 1.61], [2.77, 0, 1.37, 2.44]]) {
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const t = (i + .5) / steps;
      const px = THREE.MathUtils.lerp(x1, x2, t);
      const pz = THREE.MathUtils.lerp(z1, z2, t);
      // Keep the angled leaf continuous without boxing out the middle of the doorway.
      obstacle(px - .075, px + .075, pz - .16, pz + .16, 3.65);
    }
  }
  placeLoot('bandage', x + .1, z + 19.7 * scale, farm.position.y + .86 * scale);
  mapBuildings.push({ x, z: z + 11 * scale, width: 14.4 * scale, depth: 22 * scale, enterable: true, farm: true });
}
addAbandonedFarm();
const { district: skyline, cityStart, cityDoors, cityFloorAt, updateBlocks } = await addCity(scene, {
  box, batchFurniture, solidBounds, mapBuildings, placeLoot, placeChest, furnitureWood, assets, batchVillageParts,
  addCollider, multiDraw: !exportingVillage && renderer.extensions.has('WEBGL_multi_draw'),
});
const pilot = addApartment(scene, { assets, textures: villageTextures, box, solidBounds, addCollider,
  placeLoot, mapBuildings, floorboards, furnitureWood, storey: STOREY });
const updateShelters = exportingVillage ? () => false : addShelters(scene, {
  box, gabledRoof, solidBounds, addCollider, batchFurniture, mapBuildings, placeLoot, masonry, floorboards,
  furnitureWood, shingles, tileRoof, clue,
});
if (!exportingVillage) addMetro(scene, { box, solidBounds, mapBuildings, placeLoot, batchFurniture });
const updateSites = exportingVillage ? null : addSites(scene, { solidBounds, mapBuildings, placeChest, placeLoot, box, masonry, floorboards, batchFurniture });
if (!exportingVillage) addOutpost(scene, { solidBounds, mapBuildings, placeLoot });
const workshopSite = exportingVillage ? null : addWorkshop(scene, { ...farmContext, addCollider, chests });
if (!exportingVillage) addGarages(scene, farmContext);
const ruralDoors = workshopSite ? [...houses, workshopSite.entry, ...shelters.map(h => h.entry)] : houses;
const urbanDoors = [pilot.door, ...cityDoors, ...houses.filter(h => inCity(h.x, h.z))];
const doors = [...ruralDoors, pilot.door, ...cityDoors];
for (const entry of doors) entry.doorBounds.entry = entry;
if (exportingVillage) {
  await updateModels(scene.position, true);
  const gameplayObjects = new Set([sky, distantHomes, sun.target, ...lootItems.map(item => item.mesh), ...chests.map(c => c.group)]);
  const worldObjects = scene.children.filter(object => !gameplayObjects.has(object));
  window.exportUnityVillage = async () => {
    const { exportVillage } = await import('./unity-export.js');
    return exportVillage([...worldObjects, ...vehicles.map(vehicle => vehicle.root)]);
  };
}
const BUILD_TILE = 3;
const WALL_HEIGHT = 2.55;
const windowGlass = new THREE.MeshStandardMaterial({
  color: 0x9cd1d7, roughness: .18, transparent: true, opacity: .28, depthWrite: false,
});
const buildPieces = {
  wall: { cost: 3, height: WALL_HEIGHT, depth: .2 },
  doorway: { cost: 4, height: WALL_HEIGHT, depth: .2 },
  windowWall: { cost: 3, height: WALL_HEIGHT, depth: .2 },
  window: { cost: 1, height: 1.12, depth: .12 },
  rail: { cost: 1, height: .86, depth: .14 },
  stairs: { cost: 5, height: WALL_HEIGHT, depth: BUILD_TILE },
  floor: { cost: 2, height: .14, depth: BUILD_TILE },
  roof: { cost: 5, height: .19, depth: BUILD_TILE },
  storage: { cost: 6, height: .72, depth: .85 },
  camp: { cost: 4, height: .35, depth: 1.86 },
  annex: { cost: 8, height: 2.68, depth: 3 },
};
const buildDirections = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const buildTypes = Object.keys(buildPieces);
const buildIcons = {
  wall: 'M3 4H25V24H3ZM3 9H25M3 14H25M3 19H25M7 4V24M21 4V24',
  doorway: 'M3 24V4H25V24H3ZM9 24V8H19V24M15 16H17',
  windowWall: 'M3 4H25V24H3ZM7 9H21V18H7ZM3 21H25M3 6H25',
  window: 'M4 4H24V23H4ZM14 4V23M4 13H24M2 25H26',
  rail: 'M3 9H25M3 16H25M5 7V23M23 7V23M11 9V16M17 9V16',
  stairs: 'M2 23H26V4H20V9H14V14H8V19H2ZM8 19H26M14 14H26M20 9H26',
  floor: 'M2 15L14 8L26 15L14 22ZM2 15V18L14 25L26 18V15M6 13L18 20M10 10L22 17',
  annex: 'M2 24H26M5 24V10M23 24V10M2 10L14 4L26 10H2Z',
  camp: 'M7 4H21V25H7ZM7 11H21M10 7H18M10 20H18',
  storage: 'M2 7H26V23H2ZM2 12H26M7 7V23M21 7V23M12 11H16V15H12Z',
  roof: 'M2 16L12 6H18L26 16H2ZM6 16V21H22V16M10 16L17 6M15 16L20 10',
};
function buildIcon(type) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 28 28');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', buildIcons[type]);
  svg.append(path);
  return svg;
}
const shortcuts = document.querySelector('#build-shortcuts');
const undoButton = document.querySelector('#undo-build');
buildTypes.forEach((type, index) => {
  const cell = document.createElement('span');
  cell.append(type === 'annex' ? 'P' : String((index + 1) % 10), buildIcon(type));
  shortcuts.append(cell);
});
function refreshShortcuts() {
  if (!buildMode) return;
  buildTypes.forEach((type, i) => {
    shortcuts.children[i].classList.toggle('selected', type === buildMode);
    shortcuts.children[i].classList.toggle('unavailable', wood < buildPieces[type].cost);
  });
  document.querySelector('#build-caption').textContent =
    t(buildMode) + ' · ' + t('partCost', buildPieces[buildMode].cost) + '     ' + t('buildKeys');
}
const ghostMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: .37, depthWrite: false });
const buildGhost = new THREE.Group();
scene.add(buildGhost);
buildGhost.visible = false;

function buildMesh(group, type, material, collidable = false) {
  const { height, depth } = buildPieces[type];
  const add = (w, h, d, x, y, z) => {
    const piece = box(w, h, d, material, x, y, z, group);
    if (collidable && type !== 'stairs' && type !== 'window') addCollider(piece, type === 'roof' || type === 'floor');
    else piece.castShadow = false;
    return piece;
  };
  if (type === 'annex') {
    const beam = collidable ? doorWood : material;
    add(3, .14, 3, 0, .07, 0);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) add(.14, 2.54, .14, side * 1.41, 1.41, end * 1.41);
      box(.16, .2, 3, beam, side * 1.41, 2.57, 0, group);
      for (const end of [-1, 1]) {
        box(.66, .11, .13, beam, side * 1.18, 2.3, end * 1.41, group).rotation.z = side * .78;
      }
    }
    add(3, .13, 3, 0, 2.69, 0);
    for (let i = 0; i < 8; i++) box(.36, .055, 3.02, collidable ? shingles : material, (i - 3.5) * .375, 2.78, 0, group);
    if (collidable) batchFurniture(group);
  } else if (type === 'camp') {
    add(.88, .16, 1.86, 0, .08, 0);
    box(.74, .13, .38, collidable ? trim : material, 0, .225, -.66, group);
    box(.86, .09, 1.14, collidable ? blanket : material, 0, .2, .34, group);
    for (const z of [.05, .65]) box(.87, .02, .055, collidable ? trim : material, 0, .25, z, group);
    if (collidable) batchFurniture(group);
  } else if (type === 'storage') {
    add(1.29, height, depth, 0, height / 2, 0);
    add(.17, .19, .09, 0, .54, .46);
  } else if (type === 'stairs') {
    for (let i = 0; i < 14; i++) {
      const run = i === 13 ? .79 : .17;
      add(3, .16, run, 0, (i + 1) * height / 14 - .08, 1.5 - i * .17 - run / 2);
    }
    for (const x of [-1.28, 1.28]) {
      const beam = box(.17, .22, 3.35, material, x, 1.13, .38, group);
      beam.rotation.x = .82;
    }
    if (collidable) batchFurniture(group);
  } else if (type === 'window') {
    for (const side of [-1, 1]) {
      add(.09, height, depth, side * .905, 1.53, 0);
      add(1.72, .09, depth, 0, 1.53 + side * .515, 0);
    }
    add(.06, .94, depth, 0, 1.53, 0);
    add(1.72, .055, depth, 0, 1.57, 0);
    add(2.06, .075, .37, 0, .95, 0);
    const glass = box(1.9, 1.12, collidable ? .024 : .24, collidable ? windowGlass : material, 0, 1.53, 0, group);
    glass.castShadow = false;
    return glass;
  } else if (type === 'windowWall') {
    add(3, .97, depth, 0, .485, 0);
    add(3, .46, depth, 0, height - .23, 0);
    for (const side of [-1, 1]) add(.55, 1.12, depth, side * 1.225, 1.53, 0);
  } else if (type === 'doorway') {
    for (const side of [-1, 1]) add(.79, height, depth, side * 1.105, height / 2, 0);
    add(1.42, .45, depth, 0, height - .225, 0);
  } else {
    add(BUILD_TILE, height, depth, 0, height / 2, 0);
  }
}
function fitWindow(wall) {
  // Keep the existing wall collider. Fill only the gap for an open window wall.
  if (wall.type === 'wall') {
    for (const part of wall.group.children) part.geometry.dispose();
    wall.group.clear();
    buildMesh(wall.group, 'windowWall', floorboards);
  }
  const pane = buildMesh(wall.group, 'window', doorWood, true);
  if (wall.type === 'windowWall') wall.bounds.push(addCollider(pane));
  wall.type = 'window';
  batchFurniture(wall.group);
}
function addPilings(group) {
  const { x, y, z } = group.position;
  for (const side of [-1, 1]) {
    box(.21, .18, BUILD_TILE, doorWood, side * 1.18, -.09, 0, group);
    for (const end of [-1, 1]) {
      const dx = side * 1.18, dz = end * 1.18;
      const length = Math.max(.2, y - elevation(x + dx, z + dz) + .24);
      const post = box(.22, length, .22, doorWood, dx, -length / 2, dz, group);
      addCollider(post);
    }
  }
  batchFurniture(group);
}
function createStructure(site) {
  const { type, key, x, z, y, rotation, base } = site;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotation;
  scene.add(group);
  group.userData.construction = true;
  const limit = walls.length;
  if (type === 'camp') {
    buildMesh(group, type, floorboards, true);
    const marker = { x, z, width: .88, depth: 1.86, built: true, camp: true };
    const camp = { ...site, group, marker, bounds: walls.slice(limit) };
    campsites.add(camp);
    mapBuildings.push(marker);
    structures.set(key, camp);
    return;
  }
  if (type === 'storage') {
    const chest = placeChest(x, z, y, [], rotation, group);
    structures.set(key, { ...site, group, chest, bounds: walls.slice(limit) });
    return;
  }
  buildMesh(group, type, type === 'roof' ? shingles : floorboards, true);
  if (site.pier) addPilings(group);
  let door, marker;
  if (type === 'doorway') {
    const hinge = new THREE.Group();
    hinge.position.set(-.705, 0, 0);
    group.add(hinge);
    const leaf = box(1.35, 2.07, .13, doorWood, .68, 1.035, 0, hinge);
    box(.13, .095, .22, trim, 1.18, 1.02, 0, hinge);
    door = { front: x, z, base, hinge, door: leaf, open: false, swing: 1, doorBounds: addCollider(leaf),
      normal: { x: -site.dx, z: -site.dz } };
    builtDoors.push(door);
    door.doorBounds.entry = door;
  }
  if (type === 'floor' || type === 'roof' || type === 'annex') {
    marker = { x, z, annex: type === 'annex', base, width: BUILD_TILE, depth: BUILD_TILE, enterable: true, built: true };
    mapBuildings.push(marker);
    if (marker.annex) annexes.add(marker);
  }
  structures.set(key, { ...site, group, bounds: walls.slice(limit), door, marker });
}
function person(zombie = false, medic = false, variant = null) {
  const group = new THREE.Group();
  const model = zombie ? variant || characterKit[medic ? 2 : 1] || characterKit[1] : characterKit[0];
  if (model) {
    if (!zombie) {
      group.userData.arms = [-.343, .343].map(x => {
        const arm = new THREE.Group();
        arm.position.set(x, 1.6, 0);
        group.add(arm);
        return arm;
      });
    }
    addCharacterModel(group, model, zombie);
    scene.add(group);
    return group;
  }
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
function animatePerson(person, moving, time, dt, zombie = false, running = false) {
  if (updateCharacterModel(person, dt, moving, running)) return;
  const swing = moving ? Math.sin(time * 8) * .55 : 0;
  person.userData.limbs[0].rotation.x = swing;
  person.userData.limbs[1].rotation.x = -swing;
  person.userData.arms[0].rotation.x = zombie ? -1.1 + swing * .2 : -swing;
  person.userData.arms[1].rotation.x = zombie ? -1.1 - swing * .2 : swing;
}
function blocked(x, z, radius = .35, base = elevation(x, z)) {
  return !!solidAt(x, z, radius, base);
}
function solidAt(x, z, radius, base) {
  return rockBarrier(x, z, radius) || nearbyWalls(x, z).find(w => !w.walkable && w.max.y > base + .19 && w.min.y < base + 1.64 &&
    x > w.min.x - radius && x < w.max.x + radius && z > w.min.z - radius && z < w.max.z + radius) ||
    forest.treesNear(x, z, radius + .78).find(tree =>
      tree.hits < 3 && Math.hypot(tree.x - x, tree.z - z) < radius + tree.radius);
}
const velocity = new THREE.Vector3();
const handlePoint = new THREE.Vector3();
let doorMotion = null;
function rotateDoor(door, angle) {
  door.hinge.rotation.y = angle;
  door.door.updateWorldMatrix(true, true);
  door.doorBounds.setFromObject(door.door);
  door.sync?.();
}
function unboard(door) {
  if (door.boards) removeGeometryGroup(door.boards);
  door.boards = null;
  door.strength = 0;
}
function reinforceDoor() {
  if (mounted || buildMode || airborne || playerAction || doorMotion || meleeSwing !== null) return;
  const door = interactionTarget().door;
  if (!door || door.open || door.hinge.rotation.y !== 0) return;
  const center = door.doorBounds.getCenter(new THREE.Vector3());
  center.y = player.position.y;
  const approach = center.clone().lerp(player.position, .36);
  if (!clearMeleePath(player.position, approach)) return;
  if (door.boards) {
    unboard(door);
    updateWood(1);
    setNotice('boardsRemoved');
    return;
  }
  if (wood < 2) return setNotice('woodCost', 2);
  boardDoor(door, 6);
  updateWood(-2);
  setNotice('reinforced');
}
function boardDoor(door, strength) {
  const center = door.doorBounds.getCenter(new THREE.Vector3());
  const boards = new THREE.Group();
  const size = door.doorBounds.getSize(new THREE.Vector3());
  boards.position.copy(center);
  boards.position.y = door.base ?? 0;
  boards.rotation.y = size.z > size.x ? Math.PI / 2 : 0;
  boards.userData.construction = true;
  for (const side of [-1, 1]) {
    const plank = box(Math.max(size.x, size.z) + .28, .18, Math.min(size.x, size.z) + .11,
      floorboards, 0, 1.17 + side * .31, 0, boards);
    plank.rotation.z = side * .16;
  }
  scene.add(boards);
  door.strength = strength;
  door.boards = boards;
  door.hits = 0;
}
function assaultDoor(zombie) {
  const p = zombie.mesh.position;
  for (const wall of nearbyWalls(p.x, p.z)) {
    const door = wall.entry;
    if (!door || doorMotion?.door === door || !facingDoor(door, p, player.position)) continue;
    const result = strikeDoor(door, animationTime);
    if (result === 'wait') return false;
    zombie.stunned = animationTime + .7;
    playCharacterClip(zombie.mesh, 'Idle_Attack', true);
    if (result === 'break') {
      unboard(door);
      setNotice('boardsBroken');
    } else if (result === 'open') {
      const normal = door.normal;
      door.swing = door.side ? -Math.sign(p.x - door.front) : normal ?
        Math.sign((p.x - door.front) * normal.x + (p.z - door.z) * normal.z) : Math.sign(p.z - door.z);
      setDoor(door, true);
      if (touchesDoor(door, player.position) || zombies.some(z => touchesDoor(door, z.mesh.position))) setDoor(door, false);
      else setNotice('doorForced');
    }
    return true;
  }
  return false;
}
function setDoor(door, open) {
  if (open) unboard(door);
  door.hits = 0;
  door.open = open;
  rotateDoor(door, open ? (door.swing ?? -door.side) * Math.PI / 2 : 0);
}
function beginDoor(door) {
  if (door.boards) return setNotice('unboardFirst');
  if (doorMotion || meleeSwing !== null) return;
  const normal = door.normal;
  const side = Math.sign(normal ? (player.position.x - door.front) * normal.x +
    (player.position.z - door.z) * normal.z : player.position.z - door.z) || 1;
  const across = Math.sign(player.position.x - door.front) || 1;
  if (!door.open && door.hinge.rotation.y === 0) door.swing = door.side ? -across : side;
  const reach = (door.pilot || door.native) && !door.open && door.hinge.rotation.y === 0;
  const stepBack = !normal && door.open && (door.side ? door.swing === across : door.swing === -side);
  const facing = side > 0 ? 0 : Math.PI;
  const stand = new THREE.Vector3(door.front + (door.native ? .1 : .2), player.position.y,
    door.z + side * (door.native ? .62 : .57));
  if (stepBack) {
    stand.copy(player.position);
    if (door.side) stand.x = door.front + across * 2.08;
    else if (door.native && side > 0 && door.base > 1) {
      stand.x = door.front + 1.15;
      stand.z = door.z + .85;
    } else stand.z = door.z + side * 2.08;
  }
  if (reach && !clearMeleePath(player.position, stand)) return;
  doorMotion = { door, side, reach, stepBack, facing, stand, time: 0, approach: 0,
    start: door.hinge.rotation.y, end: door.open ? 0 : (door.swing ?? -door.side) * Math.PI / 2 };
  if (reach) updateWeapon();
  velocity.setScalar(0);
}
function finishDoor() {
  const { reach } = doorMotion;
  doorMotion = null;
  if (reach) updateWeapon();
}
function advanceDoor(dt) {
  const state = doorMotion;
  const { door, reach, side, stand } = state;
  if (reach || state.stepBack) {
    if (reach) turnPlayer(state.facing, dt, 18);
    const toStand = stand.clone().sub(player.position);
    toStand.y = 0;
    if (toStand.lengthSq() > .0025) {
      state.approach += dt;
      if (state.approach > 1.1) return finishDoor();
      moveOnGround(player.position, toStand.clampLength(0, 2.55 * dt));
      updateCharacterModel(player, dt, true, false, 1.2);
      return;
    }
  }
  state.time += dt;
  const delay = reach ? .27 : 0;
  const t = THREE.MathUtils.smoothstep(state.time - delay, 0, .48);
  const previous = door.hinge.rotation.y;
  rotateDoor(door, THREE.MathUtils.lerp(state.start, state.end, t));
  if (touchesDoor(door, player.position) || zombies.some(z => touchesDoor(door, z.mesh.position))) {
    // Stop at contact and let the next interaction resume the same swing.
    rotateDoor(door, previous);
    finishDoor();
    return;
  }
  updateCharacterModel(player, dt, false);
  if (reach) {
    if (door.native) handlePoint.set(.82, 1.04, side * .14);
    else handlePoint.set(1.3, 1.05, side * .16);
    door.hinge.localToWorld(handlePoint);
    const contact = THREE.MathUtils.smoothstep(state.time, 0, delay);
    reachHandle(player, handlePoint, contact * (1 - THREE.MathUtils.smoothstep(t, 0, .55)), side < 0);
  }
  if (t === 1) {
    door.open = !door.open;
    door.hits = 0;
    finishDoor();
  }
}
function turnPlayer(angle, dt, response) {
  const delta = angle - player.rotation.y;
  player.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-response * dt));
}
function touchesDoor(house, position) {
  const { min, max } = house.doorBounds;
  return position.y < max.y && position.y + 1.65 > min.y &&
    position.x > min.x - .35 && position.x < max.x + .35 &&
    position.z > min.z - .35 && position.z < max.z + .35;
}
function stairHouseAt(x, z) {
  if (Math.abs(x - pilot.x) < 8 && Math.abs(z - pilot.z) < 8) return pilot;
  return houses.find(h => h.stairs && Math.abs(x - h.x) < 3.91 && Math.abs(z - h.z) < 3.91);
}
function stairHeight({ center, width, start, end }, x, z) {
  if (Math.abs(x - center) >= width / 2 || z >= end) return null;
  return Math.max(.12, THREE.MathUtils.clamp((z - start) / (end - start), 0, 1) * STOREY);
}
function canWalkAt(x, z, base) {
  if (touchesCar(x, z, base)) return false;
  if (atCliff(x, z) || blocked(x, z, .35, base)) return false;
  const stair = metroStair(x, z, base);
  const dock = loadingHeight(x, z);
  if (dock !== null) return dock - base < .48;
  if (stair || base < -7) {
    if (stair && !stair.ready && z < stair.z + 4.8 && base >= -.15) return false;
    const floor = metroFloor(x, z, base);
    return floor !== null && floor - base < .48;
  }
  if ((structures.size || base < 0 || farmInside(x, z)) && walkingHeight(x, z, base) - base > .48) return false;
  if (inCity(x, z) && !stairHouseAt(x, z)) {
    return Math.abs((cityFloorAt(x, z, base) ?? 0) - base) < .49;
  }
  const house = stairHouseAt(x, z);
  if (house === pilot && z < pilot.stairs.start && base > STOREY - .18) return true;
  const height = house ? stairHeight(house.stairs, x, z) : null;
  return height === null || Math.abs(height - base) < .46;
}
function walkingHeight(x, z, previousHeight) {
  if (annexes.size) {
    for (const bay of annexes) {
      if (Math.abs(x - bay.x) <= 1.5 && Math.abs(z - bay.z) <= 1.5) return bay.base;
    }
  }
  const deck = workshopFloor(x, z);
  if (deck !== null) return deck;
  const farm = farmFloor(x, z, previousHeight);
  if (farm !== null) return farm;
  const dock = loadingHeight(x, z);
  if (dock !== null) return dock;
  if (inBunker(x, z, previousHeight)) return bunkerRoom.y;
  const metro = metroFloor(x, z, previousHeight);
  if (metro !== null) return metro;
  const shelter = shelterFloor(x, z, previousHeight);
  if (shelter !== null) return shelter;
  const house = stairHouseAt(x, z);
  if (house) {
    if (house === pilot && z < pilot.stairs.start && previousHeight > STOREY - .18) return STOREY;
    const height = stairHeight(house.stairs, x, z);
    return height ?? (previousHeight > STOREY - .18 ? STOREY : .12);
  }
  const streetFloor = cityFloorAt(x, z, previousHeight);
  if (streetFloor !== null) return streetFloor;
  const terrain = elevation(x, z);
  if (!structures.size) return terrain;
  const column = Math.floor(x / BUILD_TILE), row = Math.floor(z / BUILD_TILE);
  const top = Math.min(maxLevels - 1, Math.ceil((previousHeight - terrain + .5) / WALL_HEIGHT));
  for (let level = top; level >= 0; level--) {
    const stairs = structures.get(tileKey('stairs', column, row, level));
    if (stairs && stairs.base <= previousHeight + .48) {
      const run = 1.5 + (x - stairs.x) * stairs.dx + (z - stairs.z) * stairs.dz;
      return stairs.base + Math.min(1, run / 2.3) * WALL_HEIGHT;
    }
    const floor = structures.get(tileKey('floor', column, row, level));
    if (floor && floor.base <= previousHeight + .48) return floor.base;
    const roof = structures.get(tileKey('roof', column, row, level));
    if (roof && roof.y + .19 <= previousHeight + .48) return roof.y + .19;
  }
  return terrain;
}
let airborne = false, verticalSpeed = 0, landing = 0, launchHeight = 0;
// Short, non-looping actions own movement until the authored contact frame.
let playerAction = null;
function startAction(name, duration, target, extra = {}) {
  const clip = player.userData.characterRig?.clips.get(name);
  velocity.setScalar(0);
  if (target) player.rotation.y = Math.atan2(player.position.x - target.x, player.position.z - target.z);
  playerAction = { name, duration, time: 0, target, ...extra };
  updateWeapon();
  if (clip) playCharacterClip(player, name, true, clip.duration / duration);
}

function climbTarget() {
  const p = player.position;
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
  const walls = nearbyWalls(p.x, p.z);
  // Sample the whole approach, including headroom above the starting position.
  for (let distance = .1; distance <= 1.3; distance += .1) {
    const x = p.x + dx * distance, z = p.z + dz * distance;
    const obstacle = walls.find(w => !w.walkable && w.max.y > p.y + .19 &&
      x >= w.min.x && x <= w.max.x && z >= w.min.z && z <= w.max.z);
    if (!obstacle) continue;
    const top = obstacle.max.y;
    if (top - p.y < .65 || top - p.y > 1.15) return;
    const end = distance + .32;
    const landing = new THREE.Vector3(p.x + dx * end, top, p.z + dz * end);
    if (!obstacle.containsPoint(landing) || atCliff(landing.x, landing.z)) return;
    for (let d = 0; d <= end + .1; d += .1) {
      const px = p.x + dx * Math.min(end, d), pz = p.z + dz * Math.min(end, d);
      if (blocked(px, pz, .35, top) || walls.some(w => w.min.y > p.y + 1.6 &&
          w.min.y < top + 1.65 && px > w.min.x - .35 && px < w.max.x + .35 &&
          pz > w.min.z - .35 && pz < w.max.z + .35)) return;
    }
    return landing;
  }
}

function advanceAction(dt) {
  const a = playerAction;
  const fraction = Math.min(1, (a.time += dt) / a.duration);
  sampleCharacterPose(player.userData.characterRig, dt);
  if (a.name === 'Pickup' || a.name === 'OpenChest') {
    const contact = a.chest ? .47 : .36;
    handlePoint.copy(a.target);
    if (a.chest) handlePoint.y += .76 + .34 * THREE.MathUtils.smoothstep(fraction, .42, .7);
    const weight = 1 - THREE.MathUtils.smoothstep(Math.abs(fraction - contact), .03, .24);
    reachHandle(player, handlePoint, weight, true);
  }
  if (a.name === 'Climb') {
    const rise = THREE.MathUtils.smoothstep(fraction, .08, .66);
    player.position.lerpVectors(a.start, a.target, THREE.MathUtils.smoothstep(fraction, .54, .97));
    player.position.y = THREE.MathUtils.lerp(a.start.y, a.target.y, rise);
  } else if (a.name === 'OpenChest') {
    a.chest.lid.rotation.x = THREE.MathUtils.lerp(a.angle, -1.35, THREE.MathUtils.smoothstep(fraction, .38, .72));
  } else if (a.supply) {
    poseSupply(player, a.supply, a.name, fraction);
  } else if (!a.loot.taken && fraction >= .36) {
    collectLoot(a.loot);
  }
  if (fraction < 1) return;
  playerAction?.supply?.removeFromParent();
  playerAction = null;
  updateWeapon();
  if (a.chest) {
    activeChest = a.chest;
    needsRender = true;
    showMenu('storage');
  }
}

function jump() {
  if (underground(player.position) || inBunker(player.position.x, player.position.z, player.position.y)) return;
  if (playerAction || airborne || mounted || doorMotion || meleeSwing !== null || vitals.exhausted || vitals.stamina < 12) return;
  vitals.stamina -= 12;
  const ledge = !buildMode && !keys.KeyS && climbTarget();
  if (ledge) {
    startAction('Climb', .68, ledge, { start: player.position.clone() });
    return;
  }
  launchHeight = player.position.y;
  verticalSpeed = 7.15;
  const takeoff = player.userData.characterRig?.clips.get('Jump');
  if (takeoff) playCharacterClip(player, 'Jump', true, takeoff.duration / (verticalSpeed / 20));
  airborne = true;
  landing = 0;
}
function moveOnGround(position, step) {
  const x = THREE.MathUtils.clamp(position.x + step.x, -worldLimit, worldLimit);
  const z = THREE.MathUtils.clamp(position.z + step.z, -worldLimit, worldLimit);
  const controlled = position === player.position;

  if (controlled && airborne) {
    const allowed = (px, pz) => !atCliff(px, pz) && !blocked(px, pz, .35, position.y) &&
      (launchHeight > -7 || metroFloor(px, pz, launchHeight) !== null);
    if (allowed(x, position.z)) position.x = x;
    if (allowed(position.x, z)) position.z = z;
    return;
  }
  if (canWalkAt(x, position.z, position.y)) position.x = x;
  if (canWalkAt(position.x, z, position.y)) position.z = z;
  let support = walkingHeight(position.x, position.z, position.y);
  if (controlled && position.y - support > .19) {
    for (const wall of nearbyWalls(position.x, position.z)) {
      if (Math.abs(position.y - wall.max.y) < .02 &&
          position.x > wall.min.x - .34 && position.x < wall.max.x + .34 &&
          position.z > wall.min.z - .34 && position.z < wall.max.z + .34) support = wall.max.y;
    }
  }
  if (controlled && position.y - support > .49) {
    airborne = true;
    launchHeight = position.y;
    verticalSpeed = 0;
  } else position.y = support;
}
function updateJump(dt) {
  landing = Math.max(0, landing - dt);
  if (!airborne) return;
  const p = player.position;
  let next = p.y + verticalSpeed * dt - 10 * dt * dt;
  verticalSpeed -= 20 * dt;
  // Keep the original storey while jumping. A high arc must not select the next apartment.
  let support = walkingHeight(p.x, p.z, Math.min(launchHeight, p.y));
  for (const wall of nearbyWalls(p.x, p.z)) {
    if (p.x < wall.min.x - .34 || p.x > wall.max.x + .34 ||
        p.z < wall.min.z - .34 || p.z > wall.max.z + .34) continue;
    if (wall.min.y >= p.y + 1.63 && next + 1.64 > wall.min.y) {
      next = wall.min.y - 1.64;
      verticalSpeed = Math.min(verticalSpeed, 0);
    }
    if (wall.max.y <= p.y + .19) support = Math.max(support, wall.max.y);
  }
  if (verticalSpeed <= 0 && next <= support) {
    next = support;
    landing = .24;
    airborne = false;
    verticalSpeed = 0;
  }
  p.y = next;
}
progress(4, 'Preparing survivors and vehicles…');
const characterKit = await characterKitLoading;
const vehicles = [marshstalker(scene)];
const carAudio = createCarAudio();
const car = createCar(scene, { x: marshStop.x, z: marshStop.z + 8, yaw: 0 });
vehicles.push(car);
parkVehicle(car, car.stop.x, car.stop.z, car.stop.yaw);

function carObstacle(x, z, radius, y) {
  if (creekDepth(x, z) > .28 && y <= waterLevel(x, z)) return 'water';
  return atCliff(x, z) ||
    loadingHeight(x, z) !== null || metroStair(x, z) || farmSteps(x, z) || stairwell(x, z) ||
    solidAt(x, z, radius, y) || vehicles.some(b => b !== car &&
      Math.hypot(x - b.root.position.x, z - b.root.position.z) < radius + .7);
}

function carImpact(hit, speed, damage) {
  carAudio.impact(speed);
  const force = speed >= 12 ? 3 : speed >= 7 ? 2 : 1;
  let message = 'carImpact';
  if (hit.species !== undefined) {
    for (let i = 0; i < force && hit.hits < 3; i++) forest.cutTree(hit, car.root.position);
    message = hit.hits >= 3 ? 'carFelledTree' : 'carHitTree';
  } else if (hit.entry?.strength) {
    const door = hit.entry;
    door.strength = Math.max(0, door.strength - force * 2);
    if (!door.strength) unboard(door);
    message = door.strength ? 'carHitBoards' : 'carBrokeBoards';
  }
  setNotice(car.condition ? message : 'carDisabled', damage);
}

function repairCar() {
  if (car.speed !== 0) return setNotice('carStop');
  if (car.condition >= 100) return;
  if (wood < 2) return setNotice('carNeedsWood');
  updateWood(-2);
  car.setCondition(car.condition + 25);
  setNotice('carRepaired', car.condition);
}

function touchesCar(x, z, base) {
  const p = car.root.position;
  if (Math.abs(base - p.y) > 1.8 || Math.hypot(x-p.x, z-p.z) > 3) return false;
  const c = Math.cos(car.yaw), s = Math.sin(car.yaw);
  return Math.abs((x-p.x)*c - (z-p.z)*s) < 1.28 && Math.abs((x-p.x)*s + (z-p.z)*c) < 2.46;
}

function parkNearPlayer() {
  const p = player.position;
  for (const distance of [1.85, 3, 5, 8, 12]) {
    for (let i = 0; i < 16; i++) {
      const angle = yaw + i * Math.PI / 8;
      const x = p.x - Math.sin(angle)*distance, z = p.z - Math.cos(angle)*distance;
      for (const heading of [angle + Math.PI/2, angle - Math.PI/2]) {
        if (!carClear(x, z, heading, carObstacle) ||
            !carClear(x - 3*Math.sin(heading), z - 3*Math.cos(heading), heading, carObstacle)) continue;
        parkVehicle(car, x, z, heading);
        player.rotation.y = yaw = angle;
        return;
      }
    }
  }
}

const player = person();
dress(player.userData.characterRig.model, survivor.finish);
const knifeArm = player.userData.arms[1];
knifeArm.rotation.order = 'YXZ';
const heldTools = {};
for (const type of ['axe', 'knife', 'bat', 'crowbar', ...Object.keys(fieldTools)]) {
  const tool = new THREE.Group();
  tool.add(lootModel(assets, type, true));
  tool.position.set(0, -.75, -.05);
  tool.rotation.x = -Math.PI / 2;
  knifeArm.add(tool);
  tool.visible = false;
  heldTools[type] = tool;
}

const MAX_HEALTH = 100;
const BITE_DAMAGE = 20;
const BITE_RANGE = 1.5;
const BITE_WINDUP = .32;
const meleeTimings = {
  ...fieldTools,
  knife: { duration: .48, impact: .19, stab: true }, axe: { duration: .91, impact: .43, axe: true },
  bat: { duration: .78, impact: .37 }, crowbar: { duration: .71, impact: .34 },
};
const FALL_DURATION = .72;
const zombies = [];
const corpses = [];
const keys = {};
const bag = createInventory(capacity, type => !!meleeTimings[type]);
const inventory = bag.items;
const vitals = freshVitals();
const meters = ['hunger', 'thirst', 'stamina'].map(key => document.getElementById(key));
const condition = document.getElementById('condition');
function showVitals() {
  for (const meter of meters) {
    const value = Math.ceil(vitals[meter.id]);
    if (meter.value !== value) meter.value = value;
    meter.parentElement.classList.toggle('low', meter.id === 'stamina' ? vitals.exhausted : value <= 25);
  }
  const message = vitals.exhausted ? t('rest') : vitals.hunger <= 25 || vitals.thirst <= 25 ? t('slow') : '';
  if (condition.textContent !== message) condition.textContent = message;
}
let backpack = null;
let wornPack;
function wearPack(type) {
  backpack = type;
  wornPack?.removeFromParent();
  const mount = player.userData.characterRig.harness;
  mount.visible = !!type;
  if (!type) return;
  wornPack = lootModel(assets, type);
  if (type === 'largePack') wornPack.scale.multiplyScalar(.51 / .59);
  positionPack(mount, wornPack);
}
let equipped = null, animationTime = 0;
let mounted = null;
let openMenu = null;
let chopTree = null;
let meleeSwing = null, meleeAim = 0, lastBite = -Infinity;
let wood = 0, buildMode = null, buildRotation = 0, noticeUntil = 0;
let yaw = 0, pitch = .16, health = MAX_HEALTH, score = 0, wave = 1, populationTick = 0, playing = false;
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
const marshSpawn = { x: marshStop.x - 1.35, z: marshStop.z + 1.5, angle: -.29 };
const devTools = import.meta.env.DEV ? createDevTools({
  player, limit: worldLimit, timber: updateWood, teleport: teleportPlayer,
  places: new Map([
    [t(city.id), city], ['Marshstalker', marshSpawn], ['Hospital', { x: clinicEntrance[0], z: clinicEntrance[1], angle: clinicEntrance[2] }],
    ['Police station', { x: precinct.x, z: precinct.z + 13 }],
    ['Bunker entrance', { x: bunkerRoom.x, z: bunkerRoom.z + 2 }],
    ...stations.map(stop => ['Metro ' + stop.code, { x: stop.x, z: stop.z + 10, angle: 0 }]),
    ...mapRegions.filter(region => region !== city).map(region => [t(region.id), region]),
    ...Object.entries(visits).map(([code, [x, z, angle, tilt]]) =>
      [code.startsWith('WF') ? 'Waterfall ' + code : code, { x, z, angle, tilt }]),
  ]),
  refill() {
    health = MAX_HEALTH;
    updateHealth();
    Object.assign(vitals, freshVitals());
    showVitals();
  },
}) : null;

function teleportPlayer(point) {
  // Search outwards only when a wall, tree or cliff blocks the requested spot.
  for (let radius = 0; radius <= 12; radius += .75) {
    const count = Math.max(1, Math.ceil(radius * 8));
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count;
      const x = point.x + radius * Math.cos(angle), z = point.z + radius * Math.sin(angle);
      if (Math.max(Math.abs(x), Math.abs(z)) > worldLimit) continue;
      const y = walkingHeight(x, z, point.y ?? elevation(x, z));
      if (!Number.isFinite(y) || !canWalkAt(x, z, y)) continue;
      if (mounted) {
        const { vehicle } = mounted;
        parkVehicle(vehicle, vehicle.root.position.x, vehicle.root.position.z, vehicle.yaw);
        mounted = null;
      }
      if (doorMotion) finishDoor();
      player.position.set(x, y, z);
      yaw = point.angle ?? yaw;
      pitch = point.tilt ?? .16;
      player.rotation.set(0, yaw, 0);
      velocity.setScalar(0);
      airborne = false;
      verticalSpeed = landing = populationTick = 0;
      updateWeapon();
      playCharacterClip(player, 'Idle');
      needsRender = true;
      noticeEl.textContent = 'X ' + x.toFixed(1) + '  Z ' + z.toFixed(1);
      noticeUntil = animationTime + 3;
      resumeGame();
      return true;
    }
  }
  return false;
}
const openWorldMap = createWorldMap(document.querySelector('#world-map'), mapBuildings, player, vehicles, forest.trees, devTools);
const startLabel = document.querySelector('#start-label');
const message = document.querySelector('#message');
let screen = 'intro';

function updateStartScreen() {
  overlay.classList.toggle('welcome', screen === 'intro');
  document.querySelector('#world-options').hidden = !!account || screen === 'pause';
  document.querySelector('#seed-form').hidden = screen === 'pause';
  message.textContent = t(screen, screen === 'death' ? score : undefined);
  startLabel.textContent = t({ intro: 'start', pause: 'resume', death: 'retry' }[screen]);
}
applyLanguage();
updateStartScreen();
weaponEl.textContent = t(equipped || 'unarmed');

function capacity() {
  return backpack ? items[backpack].capacity : pageSize;
}
function equip(type) {
  if (!inventory.includes(type)) return;
  equipped = type;
  updateWeapon();
}
function canUse(type) {
  const item = items[type];
  return !!(item?.wood || (item?.heal && health < MAX_HEALTH) || canConsume(vitals, item));
}
const inventoryPanel = createInventoryPanel({
  bag, items, itemImage, canUse,
  state: () => ({ survivor, backpack, equipped, wood }),
  isWeapon: type => !!meleeTimings[type],
  equipWeapon(type) {
    if (type) equip(type);
    else {
      equipped = null;
      updateWeapon();
    }
  },
  useSupply, resumeGame,
});

// Inventory changes apply while paused. Animate the last item when play resumes.
let pendingSupply = null;
function animateSupply() {
  const type = pendingSupply;
  pendingSupply = null;
  if (!type || mounted || airborne || doorMotion || playerAction) return;
  const name = ['water', 'milk', 'soda'].includes(type) ? 'Drink' : items[type].hunger ? 'Eat' : 'Bandage';
  const clip = player.userData.characterRig?.clips.get(name);
  if (!clip) return;
  const supply = createSupply(lootModel(assets, name === 'Bandage' ? 'bandage' : type), name);
  player.add(supply);
  startAction(name, clip.duration, null, { supply });
}
function useSupply(index) {
  const type = inventory[index];
  if (!canUse(type)) return;
  const item = items[type];
  let message;
  if (item.wood) {
    updateWood(item.wood);
    message = t('supplyWood', item.wood);
  } else {
    pendingSupply = type;
    consume(vitals, item);
    health = Math.min(MAX_HEALTH, health + (item.heal || 0));
    updateHealth();
    showVitals();
    message = item.hunger || item.thirst ? t('consumed', t(type)) : t('healthRestored', health);
  }
  bag.remove(index);
  inventoryPanel.refreshShortcuts();
  return message;
}
function clearKeys() {
  for (const key in keys) keys[key] = false;
}
function fillBuildMenu() {
  const last = structures.get(buildHistory.at(-1)?.key);
  undoButton.disabled = !last || Boolean(last.chest?.contents.length) || last.group.position.distanceTo(player.position) > 6 || airborne;
  undoButton.title = last?.chest?.contents.length ? t('emptyFirst') : last && undoButton.disabled ? t('undoRange') : '';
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
    button.append(buildIcon(type), name, detail);
    button.addEventListener('click', () => {
      setBuildMode(type);
      resumeGame();
    });
    options.append(button);
  }
}
undoButton.addEventListener('click', () => {
  undoBuild();
  fillBuildMenu();
});
function showMenu(name, developer = false) {
  if (playerAction || (name === 'build' && (mounted || doorMotion))) return;
  if (!playing && !openMenu) return;
  if (name !== 'storage') closeChest();
  openMenu = name;
  menu.classList.toggle('bag-open', name === 'inventory');
  if (name !== 'inventory') inventoryPanel.hideTip();
  setBuildMode(null);
  playing = false;
  carAudio.leave();
  clearKeys();
  if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
  document.querySelector('#menu-title').textContent = t(activeChest && !activeChest.built ? 'lootChest' : name);
  document.getElementById('storage-view').classList.toggle('hidden', name !== 'storage');
  inventoryView.classList.toggle('hidden', name !== 'inventory');
  mapView.classList.toggle('hidden', name !== 'map');
  buildView.classList.toggle('hidden', name !== 'build');
  showInventory.setAttribute('aria-pressed', String(name === 'inventory'));
  showMap.setAttribute('aria-pressed', String(name === 'map'));
  showBuild.setAttribute('aria-pressed', String(name === 'build'));
  menu.classList.remove('hidden');
  if (name === 'storage') {
    renderChest();
  } else if (name === 'inventory') {
    inventoryPanel.open();
  } else if (name === 'map') {
    devTools?.open(developer);
    openWorldMap(yaw);
    document.querySelector('.map-tools').scrollTop = 0;
    showMap.focus();
  } else {
    fillBuildMenu();
    showBuild.focus();
  }
}
function showPause() {
  setBuildMode(null);
  playing = false;
  carAudio.leave();
  clearKeys();
  screen = 'pause';
  updateStartScreen();
  overlay.classList.remove('hidden');
}
function resumeGame() {
  closeChest();
  inventoryPanel.refreshShortcuts();
  openMenu = null;
  menu.classList.add('hidden');
  if (document.pointerLockElement === renderer.domElement) {
    playing = true;
    resumeCarAudio();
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
  for (const [type, tool] of Object.entries(heldTools)) {
    tool.visible = !playerAction && !mounted && !doorMotion?.reach && equipped === type;
  }
  weaponEl.textContent = t(equipped || 'unarmed');
  knifeArm.rotation.set(0, 0, 0);
  knifeArm.position.z = 0;
}
function updateHealth() {
  healthEl.textContent = health;
  healthBar.value = health;
  document.getElementById('bag-health').value = health;
}
function nearbyChest() {
  const eye = player.position.clone();
  eye.y += 1.3;
  let nearest = Infinity, target;
  for (const chest of chests) {
    const point = chest.group.position;
    if (Math.abs(point.y - player.position.y) > 1.25 || eye.distanceToSquared(point) > 6.5) continue;
    const direction = point.clone().sub(eye);
    direction.y += .77;
    const distance = direction.length();
    if (distance > 2.15 || obstacleDistance(lootRay.set(eye, direction.normalize())) < distance - .05) continue;
    const score = targetScore(point.x, point.z);
    if (score >= nearest) continue;
    target = chest;
    nearest = score;
  }
  return target;
}
function targetScore(x, z) {
  const dx = x - player.position.x, dz = z - player.position.z;
  const d = Math.hypot(dx, dz);
  return d + 1.4 * (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / Math.max(.01, d);
}
// The prompt and E must choose the same object, even in a small room.
function interactionTarget() {
  const chest = nearbyChest(), door = nearbyDoor(), loot = nearbyLoot();
  if (chest) {
    const { x, z } = chest.group.position;
    const score = targetScore(x, z);
    if ((!door || score <= targetScore(door.front, door.z)) &&
        (!loot || score <= targetScore(loot.mesh.position.x, loot.mesh.position.z))) return { chest };
  }
  if (door && (!loot || targetScore(door.front, door.z) <= targetScore(loot.mesh.position.x, loot.mesh.position.z))) {
    return { door };
  }
  return { loot };
}
function transferItem(fromChest, index) {
  const contents = activeChest.contents;
  const source = fromChest ? contents : inventory;
  const type = source[index];
  if (!type) return;
  if (fromChest) {
    const issue = pickupMessage(type);
    if (issue) return issue;
    receiveItem(type);
    contents.splice(index, 1);
  } else {
    if (contents.length >= chestCapacity) return t('storageFull');
    contents.push(type);
    bag.remove(index);
    if (equipped === type && !inventory.includes(type)) {
      equipped = null;
      updateWeapon();
    }
  }
  return t(fromChest ? 'withdrawn' : 'stored', t(type));
}
function renderChest(message = '') {
  const chest = activeChest.contents.map((type, index) => ({ type, index, count: 1 }));
  const pack = bag.cells().filter(Boolean);
  for (const [id, list, limit] of [['chest', chest, chestCapacity], ['pack', pack, capacity()]]) {
    const container = document.getElementById(id + '-items');
    document.getElementById(id + '-count').textContent = list.length + ' / ' + limit;
    container.replaceChildren();
    if (!list.length) container.textContent = t('empty');
    list.forEach(({ type, index, count }) => {
      const button = document.createElement('button');
      button.type = 'button';
      const label = document.createElement('strong');
      const action = document.createElement('small');
      const held = id === 'pack' && type === equipped && index === inventory.indexOf(type);
      label.textContent = t(type) + (count > 1 ? ' × ' + count : '') + (held ? ' · ' + t('held') : '');
      action.textContent = id === 'pack' ? t('storeItem') : items[type].capacity ? t('wearItem') : t('takeItem');
      if (count > 1) action.textContent += ' 1';
      button.append(itemImage(type), label, action);
      button.addEventListener('click', () => renderChest(transferItem(id === 'chest', index)));
      container.append(button);
    });
  }
  document.getElementById('chest-message').textContent = message || t('storageHelp');
}
function closeChest() {
  if (!activeChest) return;
  activeChest.lid.rotation.x = activeChest.contents.length ? 0 : -1.2;
  activeChest = null;
  needsRender = true;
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
  if (inventory.includes(type)) {
    if (type === 'knife' || type.startsWith('KN')) return t('hasKnife');
    if (meleeTimings[type]?.axe) return t('hasAxe');
  }
  return bag.available(type) < 0 ? t('full') : '';
}
function receiveItem(type) {
  if (items[type].capacity) wearPack(type);
  else if (!bag.add(type)) return;
  if (meleeTimings[type]) equip(type);
  if (bag.shortcuts.includes(type)) inventoryPanel.refreshShortcuts();
}
function collectLoot(loot) {
  if (pickupMessage(loot.type)) return false;
  receiveItem(loot.type);
  loot.taken = true;
  loot.mesh.visible = false;
  return true;
}
function updateWood(amount) {
  wood += amount;
  woodEl.textContent = wood;
  refreshShortcuts();
}
function setNotice(key, value) {
  noticeEl.textContent = t(key, value);
  noticeUntil = animationTime + 2.5;
}
function nearbyDoor() {
  const { x, y, z } = player.position;
  let nearest, distanceSq = 2.2 ** 2;
  const candidates = inCity(x, z) ? urbanDoors : ruralDoors;
  for (const list of [candidates, builtDoors]) {
    for (const entry of list) {
      if (Math.abs(x - entry.front) > 2.2 || Math.abs(y - (entry.base || 0)) >= .85) continue;
      const d = (x - entry.front) ** 2 + (z - entry.z) ** 2;
      if (d < distanceSq && (!entry.native || d < 1.88 ** 2)) { distanceSq = d; nearest = entry; }
    }
  }
  return nearest;
}
function nearbyVehicle() {
  return vehicles.find(vehicle => (!vehicle.quad || vehicle.rider) && vehicle.root.position.distanceTo(player.position) < 2.3 &&
    clearMeleePath(player.position, vehicle.root.position));
}
function dismountVehicle() {
  const { vehicle, phase } = mounted;
  if (phase !== 'Ride' || Math.abs(vehicle.speed) > 2.4) return;
  const { x, z } = vehicle.root.position;
  for (const side of [-1, 1]) {
    const px = x + Math.cos(vehicle.yaw) * (vehicle.car ? 1.65 : 1.05) * side;
    const pz = z - Math.sin(vehicle.yaw) * (vehicle.car ? 1.65 : 1.05) * side;
    if (Math.max(Math.abs(px), Math.abs(pz)) > worldLimit - .4 || blocked(px, pz, .43) ||
        (vehicle.car && !canWalkAt(px, pz, elevation(px, pz))) ||
        !clearMeleePath(vehicle.root.position, new THREE.Vector3(px, elevation(px, pz), pz))) continue;
    mounted.exit = new THREE.Vector3(px, elevation(px, pz), pz);
    vehicle.speed = 0;
    finishDismount();
    return;
  }
}
function updateMountedVehicle(dt) {
  const { vehicle, phase } = mounted;
  if (phase === 'Ride') {
    yaw += vehicle.car ? driveCar(vehicle, keys, dt, carObstacle, carImpact, elevation, hitInfected) : driveQuad(vehicle, keys, dt, (x, z, radius, y) =>
      touchesCar(x, z, y) ||
      loadingHeight(x, z) !== null || metroStair(x, z) || farmSteps(x, z) || stairwell(x, z) || blocked(x, z, radius, y));
  }
  if (vehicle.car) carAudio.update(vehicle);
  player.position.copy(vehicle.root.position);
  player.rotation.set(-vehicle.root.rotation.x, vehicle.yaw, 0, 'YXZ');
}
function finishDismount() {
  const { vehicle, exit } = mounted;
  player.position.copy(exit);
  player.rotation.set(0, yaw, 0);
  parkVehicle(vehicle, vehicle.root.position.x, vehicle.root.position.z, vehicle.yaw);
  mounted = null;
  carAudio.leave();
  updateWeapon();
  playCharacterClip(player, 'Idle');
}
function interact() {
  if (playerAction || airborne || doorMotion || meleeSwing !== null) return;
  if (mounted) {
    dismountVehicle();
    return;
  }
  if (useBunker(player.position)) {
    velocity.setScalar(0);
    player.rotation.y = yaw = 0;
    return;
  }
  const action = metroAction(player.position);
  if (action) {
    const target = action.other;
    player.position.set(target.x, platformY, target.z + platformOffset);
    velocity.setScalar(0);
    yaw = player.rotation.y = Math.PI;
    pitch = .04;
    updateModels(player.position);
    return;
  }
  const { chest, door, loot } = interactionTarget();
  if (chest) {
    startAction('OpenChest', .92, chest.group.position, { chest, angle: chest.lid.rotation.x });
    return;
  }
  if (door) {
    beginDoor(door);
    return;
  }
  if (loot) {
    if (!pickupMessage(loot.type)) startAction('Pickup', .65, loot.mesh.position, { loot });
    return;
  }
  const vehicle = nearbyVehicle();
  if (!vehicle || (!vehicle.car && !player.userData.characterRig?.clips.has('Drive'))) return;
  velocity.setScalar(0);
  mounted = { vehicle };
  yaw = vehicle.yaw;
  setBuildMode(null);
  updateWeapon();
  if (vehicle.car) {
    resumeCarAudio();
    mounted.phase = 'Ride';
    pitch = .26;
    player.position.copy(vehicle.root.position);
  } else if (vehicle.quad) {
    mounted.phase = 'Ride';
    playCharacterClip(player, 'Drive');
    sampleCharacterPose(player.userData.characterRig, 0);
    player.position.copy(vehicle.root.position);
  }
}
function removeGeometryGroup(group) {
  scene.remove(group);
  group.traverse(mesh => mesh.geometry?.dispose());
}
function setBuildMode(type) {
  document.body.classList.toggle('building', Boolean(type));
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
  refreshShortcuts();
  buildRotation = 0;
  meleeSwing = null;
  buildMesh(buildGhost, type, ghostMaterial);
  buildGhost.visible = true;
}
const maxLevels = 8;
function tileKey(type, column, row, level = 0) {
  return [type, column, row, level].join(':');
}
function edgeKey(column, row, edge, level) {
  const [dx, dz] = buildDirections[edge];
  return tileKey(dx ? 'vertical' : 'horizontal', column + Number(dx > 0), row + Number(dz > 0), level);
}
function roofHeight(column, row, level) {
  const edges = buildDirections.map((_, edge) => structures.get(edgeKey(column, row, edge, level)));
  for (const side of [0, 1]) {
    const a = edges[side], b = edges[side + 2];
    if (a && b && a.type !== 'rail' && b.type !== 'rail' && Math.abs(a.base - b.base) < .24) {
      return Math.max(a.base, b.base) + WALL_HEIGHT;
    }
  }
  return null;
}
function supportAt(column, row, level) {
  for (const [dx, dz] of buildDirections) {
    const stairs = structures.get(tileKey('stairs', column + dx, row + dz, level - 1));
    if (stairs && stairs.dx === -dx && stairs.dz === -dz) return stairs.base + WALL_HEIGHT;
    const floor = structures.get(tileKey('floor', column + dx, row + dz, level));
    if (floor) return floor.base;
  }
  return roofHeight(column, row, level - 1);
}
// Reserve both ends of a flight regardless of which piece was placed first.
function stairConflict(type, column, row, edge, level) {
  if (type === 'stairs') {
    const foot = structures.get(edgeKey(column, row, (edge + 2) % 4, level));
    const landing = structures.get(edgeKey(column, row, edge, level + 1));
    return (foot && foot.type !== 'doorway') || (landing && landing.type !== 'doorway') ||
      structures.has(edgeKey(column, row, edge, level));
  }
  const [dx, dz] = buildDirections[edge];
  for (const side of [0, 1]) {
    const c = column + dx * side, r = row + dz * side;
    const flight = structures.get(tileKey('stairs', c, r, level));
    const below = structures.get(tileKey('stairs', c, r, level - 1));
    const facing = stairs => (stairs.dx * dx + stairs.dz * dz) * (side ? -1 : 1);
    if (flight && (facing(flight) === 1 || (facing(flight) === -1 && type !== 'doorway'))) return true;
    if (below && facing(below) === 1 && type !== 'doorway') return true;
  }
  return false;
}
function windowSite() {
  const { x, y, z } = player.position;
  const vx = -Math.sin(yaw), vz = -Math.cos(yaw);
  // Check the first grid edge in view from either side of the wall.
  let nearest = 4.5, target;
  for (const wall of structures.values()) {
    if (wall.type !== 'wall' && wall.type !== 'windowWall' && wall.type !== 'window' && wall.type !== 'doorway') continue;
    if (Math.abs(wall.base - y) > 1.2) continue;
    const distance = wall.dx ? (wall.x - x) / vx : (wall.z - z) / vz;
    if (!(distance > 0 && distance < nearest)) continue;
    const offset = wall.dx ? z + vz * distance - wall.z : x + vx * distance - wall.x;
    if (Math.abs(offset) > BUILD_TILE / 2) continue;
    nearest = distance;
    target = wall;
  }
  if (target && (target.type === 'wall' || target.type === 'windowWall')) {
    return { ...target, target, type: 'window', issue: '' };
  }
  return { x, y, z, rotation: 0, issue: 'needWindowWall' };
}
function roomAt(x, z, y) {
  if (inBunker(x, z, y)) return bunkerRoom;
  if (y < -7) return metroFloor(x, z, y) !== null ? 'metro' : null;
  if (y < -.3) return farmBasement(x, z, y) || cellarAt(x, z, y);
  return farmInside(x, z) || mapBuildings.find(b => (!b.built || b.annex) && !b.metro && (!b.cellar || b.hut) &&
    Math.abs(x - b.x) <= b.width / 2 && Math.abs(z - b.z) <= b.depth / 2);
}

function roomSite(type, room) {
  const p = player.position;
  const site = interiorSite(type, p, yaw, pitch, buildRotation, walkingHeight);
  const { x, y, z, rx, rz } = site;
  const contains = (a, b, h) => room ? roomAt(a, b, h) === room :
    !roomAt(a, b, h) && Math.abs(a) < worldLimit && Math.abs(b) < worldLimit &&
    !blocked(a, b, .12, h) && (creekDepth(a, b) < .12 || h > waterLevel(a, b)) && !atCliff(a, b);
  const people = [p, ...zombies.map(zombie => zombie.mesh.position)];
  const overlap = point => Math.abs(point.y - y) < 1.85 &&
    Math.abs(point.x - x) < rx + .22 && Math.abs(point.z - z) < rz + .22;
  site.issue = '';
  if (structures.has(site.key)) site.issue = 'buildOccupied';
  else if (airborne || Math.abs(p.y - y) > .15 ||
      !fitsRoom(site, walkingHeight, contains, nearbyWalls(x, z), people, buildPieces[type].height) ||
      !clearMeleePath(p, new THREE.Vector3(x, y, z)) ||
      lootItems.some(item => !item.taken && overlap(item.mesh.position)) ||
      [...doors, ...builtDoors].some(d => Math.abs((d.base ?? 0) - y) < .8 &&
        Math.abs(d.front - x) < rx + .95 && Math.abs(d.z - z) < rz + .95)) site.issue = 'buildBlocked';
  return site;
}
function nearbyCamp() {
  for (const camp of campsites) {
    if (camp.group.position.distanceTo(player.position) < 2.3 &&
        Math.abs(player.position.y - camp.y) < .4 && clearMeleePath(player.position, camp.group.position)) return camp;
  }
}
function useCamp() {
  if (mounted || airborne || playerAction || doorMotion || buildMode) return;
  const camp = nearbyCamp();
  if (!camp) return;
  const danger = zombies.some(z => campCovers(camp, z.mesh.position));
  setNotice(restAtCamp(vitals, danger));
  showVitals();
}
function extensionSite() {
  const p = player.position;
  const site = annexAt(mapBuildings, p, yaw, THREE.MathUtils.clamp(3 - pitch * 2, .6, 4.2), buildRotation);
  if (!site) return { x:p.x, y:p.y, z:p.z, rotation:0, issue:'needExterior' };
  const { x, z } = site;
  site.y = elevation(x, z);
  site.base = site.y + .14;
  site.rx = site.rz = 1.5;
  const clear = (a, b) => !roomAt(a, b, site.y) && creekDepth(a, b) < .1 && !atCliff(a, b);
  const occupied = [...zombies.map(zombie => zombie.mesh.position), ...vehicles.map(b => b.root.position)];
  const free = !airborne && Math.abs(p.y - site.y) < .5 && !forest.nearRoad(x, z, 1.48) &&
    !blocked(x, z, 1.49, site.y) && clearMeleePath(p, new THREE.Vector3(x, site.y, z)) &&
    fitsRoom(site, walkingHeight, clear, nearbyWalls(x, z), occupied, 2.82) &&
    !mapBuildings.some(b => b.built && Math.abs(x - b.x) < 1.5 + b.width / 2 && Math.abs(z - b.z) < 1.5 + b.depth / 2) &&
    !(Math.abs(Math.abs(p.x - x) - 1.41) < .46 && Math.abs(Math.abs(p.z - z) - 1.41) < .46);
  site.issue = free ? '' : 'buildBlocked';
  return site;
}
function buildSite(type) {
  if (type === 'annex') return extensionSite();
  if (type === 'window') return windowSite();
  const room = roomAt(player.position.x, player.position.z, player.position.y);
  if (type === 'camp' || (room && ['storage', 'wall', 'doorway', 'windowWall', 'rail'].includes(type))) {
    return roomSite(type, room);
  }
  const tile = BUILD_TILE;
  const here = player.position;
  const col = Math.floor(here.x / tile), line = Math.floor(here.z / tile);
  const foundation = structures.get(tileKey('floor', col, line));
  const level = Math.max(0, Math.round((here.y - (foundation?.base ?? elevation(here.x, here.z))) / WALL_HEIGHT));
  const reach = THREE.MathUtils.clamp(3.3 - pitch * 2.9, .1, 4.2);
  let column = Math.floor((here.x - Math.sin(yaw) * reach) / tile);
  let row = Math.floor((here.z - Math.cos(yaw) * reach) / tile);
  if (type === 'roof' && (roofHeight(column, row, level) === null ||
      structures.has(tileKey('roof', column, row, level))) &&
      roofHeight(col, line, level) !== null && !structures.has(tileKey('roof', col, line, level))) {
    column = col;
    row = line;
  }
  const flight = level && type === 'floor' && structures.get(tileKey('stairs', col, line, level - 1));
  if (flight && -Math.sin(yaw) * flight.dx - Math.cos(yaw) * flight.dz > .65 &&
      !structures.has(tileKey('floor', col + flight.dx, line + flight.dz, level))) {
    column = col + flight.dx;
    row = line + flight.dz;
  }
  const cx = (column + .5) * tile, cz = (row + .5) * tile;
  const offsetX = player.position.x - cx, offsetZ = player.position.z - cz;
  const nearEdge = Math.abs(offsetX) > Math.abs(offsetZ) ? (offsetX > 0 ? 1 : 3) : (offsetZ > 0 ? 2 : 0);
  const edge = (nearEdge + buildRotation + (type === 'stairs' || type === 'storage' ? 2 : 0)) % 4;
  const [dx, dz] = buildDirections[edge];
  const isWall = ['wall', 'doorway', 'windowWall', 'rail'].includes(type);
  const x = isWall ? cx + dx * tile / 2 : cx;
  const z = isWall ? cz + dz * tile / 2 : cz;
  const key = isWall ? edgeKey(column, row, edge, level) : tileKey(type, column, row, level);
  const heights = [elevation(cx, cz)];
  let wet = creekDepth(cx, cz) > .12;
  for (const ox of [-tile / 2, tile / 2]) for (const oz of [-tile / 2, tile / 2]) {
    heights.push(elevation(cx + ox, cz + oz));
    wet ||= creekDepth(cx + ox, cz + oz) > .12;
  }
  const terrain = Math.max(...heights);
  // A boundary wall can stand on the floor on either side of its shared edge.
  const floor = structures.get(tileKey('floor', column, row, level)) ||
    (isWall && structures.get(tileKey('floor', column + dx, row + dz, level)));
  const support = level ? supportAt(column, row, level) : null;
  const pier = wet && type === 'floor' && (level === 0 ||
    (level === 1 && !structures.has(tileKey('floor', column, row))));
  const bank = waterLevel(cx, cz) + .12;
  const base = floor?.base ?? support ?? (pier ? bank : terrain) + .14 + WALL_HEIGHT * level;
  const roof = type === 'roof' ? roofHeight(column, row, level) : null;
  const y = type === 'roof' ? roof ?? base + WALL_HEIGHT : type === 'floor' ? base - .14 :
    type === 'storage' && !floor ? elevation(cx, cz) : base;
  const rotation = isWall || type === 'stairs' || type === 'storage' ? edge * -Math.PI / 2 : 0;
  const margin = tile / 2 + .15;
  const aboveCellar = shelters.some(s => s.cellar && Math.abs(cx - s.x) < 5 + margin &&
    Math.abs(cz - s.z + 5) < 5 + margin);
  const villageHouse = mapBuildings.some(h => !h.built && Math.abs(h.x - cx) < h.width / 2 + margin &&
    Math.abs(h.z - cz) < h.depth / 2 + margin);
  const road = forest.nearRoad(cx, cz, margin);
  const tree = forest.treesNear(cx, cz, (margin + .42) * Math.SQRT2).some(tree =>
    tree.hits < 3 && Math.abs(tree.x - cx) < margin + tree.radius && Math.abs(tree.z - cz) < margin + tree.radius);
  const storage = type === 'storage';
  const overlapsCamp = type !== 'roof' && [...campsites].some(c => Math.abs(c.y - y) < 1.8 &&
    Math.abs(c.x - x) < c.rx + (isWall && dx ? .11 : tile / 2) &&
    Math.abs(c.z - z) < c.rz + (isWall && dz ? .11 : tile / 2));
  const occupied = (isWall || storage) && [player, ...zombies.map(zombie => zombie.mesh)].some(({ position }) =>
    Math.abs(position.y - base) < 1.6 &&
    Math.abs(position.x - x) < (storage ? (dx ? .79 : 1.01) : dx ? .53 : margin) &&
    Math.abs(position.z - z) < (storage ? (dz ? .79 : 1.01) : dz ? .53 : margin));
  let issue = '';
  if (structures.has(key) || overlapsCamp) issue = 'buildOccupied';
  else if (inBunker(cx, cz, player.position.y) || underground(player.position) || aboveCellar || villageHouse || insideFarm(cx, cz, margin) || road || tree || occupied ||
      Math.abs(cx) + margin > worldLimit || Math.abs(cz) + margin > worldLimit ||
      rockBarrier(cx, cz, margin) || atCliff(cx, cz) || level >= maxLevels || airborne ||
      (!level && !floor && (wet ? terrain > bank + .08 || bank - Math.min(...heights) > 1 : terrain - Math.min(...heights) > .4)) ||
      (type === 'stairs' && (level === maxLevels - 1 || structures.has(tileKey('roof', column, row, level)) ||
        structures.has(tileKey('floor', column, row, level + 1)) || (Math.abs(offsetX) < 1.5 && Math.abs(offsetZ) < 1.5))) ||
      (type === 'floor' && (structures.has(tileKey('stairs', column, row, level - 1)) ||
        structures.has(tileKey('roof', column, row, level - 1)))) ||
      (type === 'roof' && (structures.has(tileKey('stairs', column, row, level)) ||
        structures.has(tileKey('floor', column, row, level + 1))))) issue = 'buildBlocked';
  else if ((storage && structures.has(tileKey('stairs', column, row, level))) ||
      ((type === 'stairs' || type === 'floor') && structures.has(tileKey('storage', column, row, level)))) issue = 'buildOccupied';
  else if ((isWall || type === 'stairs') && stairConflict(type, column, row, edge, level)) issue = 'stairsBlocked';
  else if (!level && wet && !pier && !floor) issue = 'needDeck';
  else if (level && (type === 'floor' ? support === null : !floor)) issue = 'needSupport';
  else if (type === 'roof' && roof === null) issue = 'unsupportedRoof';
  return { type, key, x, z, y, base, rotation, issue, level, dx, dz, pier };
}
function tryBuild() {
  const site = buildSite(buildMode);
  const cost = buildPieces[buildMode].cost;
  if (wood < cost || site.issue) return false;
  const previous = site.target?.type;
  if (site.type === 'window') fitWindow(site.target);
  else createStructure(site);
  buildHistory.push({ key: site.key, previous, cost });
  if (!site.level && site.type === 'floor') forest.clearPlot(site.x, site.z, BUILD_TILE / 2 + .3);
  updateWood(-cost);
  setNotice('partPlaced', t(buildMode));
  return true;
}
function undoBuild() {
  if (doorMotion || airborne || !buildHistory.length) return false;
  const { key, previous, cost } = buildHistory.at(-1);
  const piece = structures.get(key);
  if (piece.chest?.contents.length) {
    setNotice('emptyFirst');
    return false;
  }
  if (piece.group.position.distanceTo(player.position) > 6) {
    setNotice('undoRange');
    return false;
  }
  // Reversing placement order keeps dependent parts supported. A window
  // upgrade restores the original wall, including its collision geometry.
  buildHistory.pop();
  structures.delete(key);
  campsites.delete(piece);
  annexes.delete(piece.marker);
  if (piece.chest) {
    chests.splice(chests.indexOf(piece.chest), 1);
    scene.remove(piece.group);
  } else removeGeometryGroup(piece.group);
  if (piece.marker) mapBuildings.splice(mapBuildings.indexOf(piece.marker), 1);
  if (piece.door) {
    unboard(piece.door);
    builtDoors.splice(builtDoors.indexOf(piece.door), 1);
  }
  for (const bounds of piece.bounds) {
    walls.splice(walls.indexOf(bounds), 1);
    for (const bucket of wallCells.values()) {
      const index = bucket.indexOf(bounds);
      if (index !== -1) bucket.splice(index, 1);
    }
  }
  if (previous) createStructure({ ...piece, type: previous });
  if (piece.marker || piece.type === 'stairs') moveOnGround(player.position, new THREE.Vector3());
  updateWood(cost);
  setNotice('undoRefund', cost);
  return true;
}
const strains = {
  howler: { hp: 3, speed: 1.43, range: 34, width: .89, height: 1.09 },
  ambusher: { hp: 2, speed: 1.15, range: 18, width: .96, height: .91 },
  walker: { hp: 2, speed: 1.55, range: 23, width: 1, height: 1 },
  medic: { hp: 2, speed: 1.52, range: 31, width: .86, height: .97 },
  brute: { hp: 4, speed: 1.27, range: 20, width: 1.38, height: 1.13 },
};
function createPopulation() {
  const random = randomFor('infected');
  const sites = [
    ['Z5', city.x + 32, city.z], ['Z6', city.x, city.z - 8], ['Z5', city.x - 32, city.z + 16], ['Z6', -22, 480],
    ['Z5', 12, 473], ['Z6', -10, 234],
  ].map(([code, x, z], i) => ({ code, x, z, phase: i, kind: 'walker', priority: true }));
  // Reserve a few persistent encounters at actual walking heights. Random
  // street spawns must never substitute for the separate platform population.
  function guard(x, z, y = 0, medic = false, doctor) {
    if (blocked(x, z, .4, y)) return;
    sites.push({ x, z, y, medic, doctor, priority: true, phase: sites.length,
      look: medic ? 1 : [0,6,2,4][sites.length % 4],
      kind: medic ? 'medic' : 'walker' });
  }
  for (const stop of stations) {
    const { x, z } = stop;
    for (const side of [-1, 1]) {
      guard(x + side * 5, z + 3);
      guard(x + side * 8, z - 5);
    }
    const platform = z + platformOffset;
    const posts = [[1, -10], [-1, -15], [1, -23], [0, -39], [6, -14], [-6, -24]];
    for (const [dx, dz] of posts) {
      const floor = metroFloor(x + dx, platform + dz, platformY);
      if (floor !== null) guard(x + dx, platform + dz, floor);
    }
  }
  for (const [dx, dz, floor, doctor] of [
    [2, 0, 0, 0], [5.2, -4.6, 0, 2], [-1.6, 4.5, 0, 0],
    [3, 0, 1, 1], [6.8, -4.3, 1, 1], [-1.5, -5.2, 1, 2],
    [12, 5, 0, 2], [11, -6, 0, 0], [-6, 10, 0, 2],
  ]) {
    guard(hospital.x + dx, hospital.z + dz, clinicGround + floor * clinicRise, true, doctor);
  }
  const guards = sites.slice();
  const areas = [
    [-19, 480, 9], [17, 448, 7],
    ...houseLots.map(({ x, z }) => [x, z, 6]),
    ...shelters.filter(h => h.generated).map(h => [h.x, h.z, 4]),
    ...mapBuildings.filter(b => inCity(b.x, b.z)).map(b => [b.x, b.z, 8]),
    ...Array.from({ length: 9 }, (_, i) => [woods.x + (i % 3 - 1) * 82,
      woods.z + (Math.floor(i / 3) - 1) * 60, 8]),
    [-45, -33, 8], [36, 24, 8], [18, -9, 9], [-27, 48, 8],
  ];
  const nextLook = { walker:0, brute:0, howler:0, ambusher:0 };
  for (const [cx, cz, count] of areas) {
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const radius = 9 + random() * 29;
      const x = cx + Math.sin(angle) * radius;
      const z = cz + Math.cos(angle) * radius;
      if (Math.abs(x) >= worldLimit || Math.abs(z) >= worldLimit || blocked(x, z, .75) ||
          atCliff(x, z) || creekDepth(x, z) > .12 || ledges.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 19)) continue;
      const roll = random();
      if (metroStair(x, z) || guards.some(s => Math.abs(s.x - x) < 2 && Math.abs(s.z - z) < 2)) continue;
      const kind = roll > .86 ? 'brute' : roll > .76 ? 'howler' : roll > .61 ? 'ambusher' : 'walker';
      sites.push({ x, z, phase: angle, kind, look:appearance(kind,nextLook[kind]++), medic: false, active: false, dead: false });
    }
  }
  return sites;
}
const infectedDemo = import.meta.env.DEV && new URLSearchParams(location.search).has('infected');
const population = createPopulation();
if (infectedDemo) {
  for (const [i, kind] of ['ambusher', 'howler'].entries()) {
    population.push({ kind, x: 9.3 + i * 2.4, z: 74, phase: i, medic: i === 1, demo: true });
  }
}
function updatePopulation() {
  const below = underground(player.position);
  for (let i = zombies.length - 1; i >= 0; i--) {
    const zombie = zombies[i];
    const onPlatform = zombie.site?.y < -7;
    if (!zombie.site || (onPlatform === below &&
        zombie.mesh.position.distanceToSquared(player.position) < (zombie.site.priority ? 82 : 64) ** 2)) continue;
    zombie.site.active = false;
    removeZombieMesh(zombie.mesh);
    zombies.splice(i, 1);
  }
  const cap = below ? 8 : inCity(player.position.x, player.position.z) ? 23 : 18;
  if (zombies.length >= cap && !inCity(player.position.x, player.position.z)) return;
  const nearby = [];
  for (const site of population) {
    if (site.dead || site.active || (site.y < -7) !== below) continue;
    const dx = player.position.x - site.x, dz = player.position.z - site.z;
    if (Math.abs(dx) > 58 || Math.abs(dz) > 58) continue;
    const distance = Math.sqrt(dx * dx + dz * dz);
    if (distance > 58 || (!site.demo && distance < (site.priority ? 3 : 18))) continue;
    if (campsites.size && [...campsites].some(c => campCovers(c, site))) continue;
    if (site.priority || zombies.length < cap) nearby.push({ site, distance });
  }
  nearby.sort((a, b) => Number(!!b.site.priority) - Number(!!a.site.priority) || a.distance - b.distance);
  // Yield distant wandering slots when approaching a staffed entrance at the cap.
  const reserve = Math.min(5, nearby.filter(n => n.site.priority && n.distance < 40).length);
  for (let i = zombies.length - 1; i >= 0 && zombies.length + reserve > cap; i--) {
    const { mesh, site } = zombies[i];
    if (site.priority || mesh.position.distanceToSquared(player.position) < 32 ** 2) continue;
    site.active = false;
    removeZombieMesh(mesh);
    zombies.splice(i, 1);
  }
  const limit = Math.min(cap, zombies.length + 5);
  for (const { site } of nearby) {
    if (zombies.length >= limit) break;
    if (blocked(site.x, site.z, .35, site.y)) continue;
    const variant = site.code ? siteInfected(site.code, characterKit) :
      characterKit.doctors[site.doctor] ?? characterKit.infected[site.look] ?? null;
    if (variant === undefined) continue;
    const mesh = person(true, site.medic, variant);
    mesh.userData.infectedId = variant?.profile?.id;
    mesh.name = site.code || (site.medic ? 'UNI3' : 'UNI2');
    if (site.y < -7) undergroundRoots.add(mesh);
    mesh.position.set(site.x, site.y ?? elevation(site.x, site.z), site.z);
    site.active = true;
    const strain = strains[site.kind];
    const rig = mesh.userData.characterRig;
    if (rig) {
      rig.kind = site.kind;
      rig.active.time = site.phase % rig.active.getClip().duration;
      const tint = { howler: 0xff5c42, ambusher: 0x7b9877, brute: 0x98736d }[site.kind];
      if (tint && !variant?.profile) rig.model.traverse(node => {
        if (!node.isMesh || !/shirt|jeans|trousers|vest|jacket/i.test(node.material.name)) return;
        node.material = node.material.clone();
        node.material.color.multiply(new THREE.Color(tint));
        node.userData.ownTint = true;
      });
    }
    mesh.scale.set(strain.width, strain.height, strain.width);
    zombies.push({ mesh, site, hp: strain.hp, biteTime: 0, nextBite: 0, elapsed: 0,
      speed: strain.speed * (.93 + randomFor('pace:' + population.indexOf(site))() * .14) });
  }
}
function removeZombieMesh(mesh) {
  undergroundRoots.delete(mesh);
  scene.remove(mesh);
  const rig = mesh.userData.characterRig;
  if (rig) {
    rig.mixer.stopAllAction();
    rig.mixer.uncacheRoot(rig.model);
    rig.model.traverse(node => node.skeleton?.dispose());
  }
  mesh.traverse(part => {
    if (part.userData.ownTint) part.material.dispose();
    if (!part.isMesh || part.userData.sharedCharacterMesh) return;
    part.geometry.dispose();
    part.material.dispose();
  });
}
const spawnRandom = randomFor('spawn');
const spawnPoints = roads.flatMap(road => road.points.filter(([x, z], index) =>
  index % 3 === 0 && Math.abs(x) < worldLimit - 25 && Math.abs(z) < worldLimit - 25 &&
  !blocked(x, z, 1) && houseLots.some(house => Math.hypot(house.x - x, house.z - z) < 52)
));
let lastSpawn;
const campDemo = import.meta.env.DEV && new URLSearchParams(location.search).has('camp');
const inventoryDemo = import.meta.env.DEV && !account && new URLSearchParams(location.search).has('inventory');
function stockPreview() {
  for (const type of ['smallPack', 'KN13', 'knife', 'bat', 'AX01', 'axe', 'crowbar', 'medkit',
    'bandage', 'bandage', 'bandage', 'salvage', 'food', 'apple', 'water', 'soda', 'water',
    'milk', 'bread', 'chocolate', 'AX05']) {
    if (!pickupMessage(type)) receiveItem(type);
  }
  bag.bind(0, 'water');
  bag.bind(1, 'bandage');
  health = 70;
  vitals.thirst = 40;
  vitals.hunger = 60;
  updateHealth();
  showVitals();
}
function placePlayer() {
  const options = new URLSearchParams(location.search);
  if (options.has('car')) {
    player.position.set(car.stop.x - 1.8, elevation(car.stop.x - 1.8, car.stop.z), car.stop.z);
    player.rotation.y = yaw = -Math.PI/2;
    pitch = .16;
    return;
  }
  if (options.has('marshstalker')) {
    const { x, z } = marshSpawn;
    player.position.set(x, elevation(x, z), z);
    player.rotation.y = yaw = marshSpawn.angle;
    pitch = .16;
    return;
  }
  const visit = visits[options.get('region')];
  if (Array.isArray(visit)) {
    const [x, z, angle, tilt] = visit;
    player.position.set(x, elevation(x, z), z);
    player.rotation.y = yaw = angle;
    pitch = tilt;
    return;
  }
  const code = options.get('site');
  if (code === 'UNI5') {
    player.position.set(farmSite.x, elevation(farmSite.x, farmSite.z - 5), farmSite.z - 5);
    player.rotation.y = yaw = Math.PI;
    pitch = .08;
    return;
  }
  if (code === precinct.code || code === 'PS08' || code === 'PD02') {
    player.position.set(precinct.x, 0, precinct.z + 14);
    player.rotation.y = yaw = 0;
    pitch = .06;
    return;
  }
  const parcel = code && mapBuildings.find(b =>
    b.code === code && (b.residence || code === 'ST5' || code === 'ST6'));
  const site = workshopVisits[code] ?? farmVisits[code] ?? tours[code] ?? parcel?.entrance ?? (parcel && [parcel.x, parcel.z + 11]);
  if (Array.isArray(site)) {
    player.position.set(site[0], elevation(site[0], site[1]), site[1]);
    player.rotation.y = yaw = site[2] ?? 0;
    pitch = .1;
    return;
  }
  const oldDepot = ['depot', 'train', 'tunnel'].includes(options.get('site'));
  if (options.has('metro') || oldDepot) {
    const code = oldDepot ? 'M3' : 'M' + options.get('metro');
    const stop = stations.find(s => s.code === code) || stations[0];
    player.position.set(stop.x, .08, stop.z + 10);
    player.rotation.y = yaw = 0;
    pitch = .05;
    return;
  }
  if (options.has('outpost')) {
    const house = options.get('outpost') === 'house';
    if (options.get('outpost') === 'cabin') player.position.set(13.93, 0, 351);
    else player.position.set(house ? 9.65 : 8.55, 0, house ? 400 : 420);
    player.rotation.y = yaw = 0;
    pitch = .05;
    return;
  }
  if (options.has('shelter')) {
    const site = shelters[Number(options.get('shelter')) - 1] || shelters[0];
    player.position.set(site.x, 0, site.z + 14);
    player.rotation.y = yaw = 0;
    pitch = .05;
    return;
  }
  if (options.has('falls')) {
    const index = options.get('falls') === '2' ? 1 : 0;
    const edge = falls[index];
    const camp = options.has('camp');
    const [x, z] = camp ? ledges[index] : [edge - 12, riverZ(edge) + 10];
    player.position.set(x, elevation(x, z), z);
    player.rotation.y = yaw = camp ? .72 : -.93;
    pitch = camp ? .18 : -.035;
    if (campDemo) updateWood(150);
    return;
  }
  if (campDemo) {
    const [x, z] = clearings[0];
    const trunk = forest.treesNear(x, z, 20).sort((a, b) =>
      Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    player.rotation.y = yaw = trunk ? Math.atan2(x - trunk.x, z - trunk.z) : 0;
    player.position.set(x, elevation(x, z), z);
    if (trunk) {
      player.position.x = trunk.x + 1.7 * Math.sin(yaw);
      player.position.z = trunk.z + 1.7 * Math.cos(yaw);
      player.position.y = elevation(player.position.x, player.position.z);
    }
    pitch = .08;
    receiveItem('axe');
    return;
  }
  const town = towns.find(t => t.id === options.get('village'));
  if (town) {
    player.position.set(town.x, 0, town.z + 21);
    player.rotation.y = yaw = 0;
    pitch = .08;
    return;
  }
  if (import.meta.env.DEV && options.has('ruin')) {
    const [x, z] = ruinLots[1];
    player.position.set(x - 1.65, elevation(x, z), z - .2);
    player.rotation.y = yaw = 0;
    pitch = .22;
    return;
  }
  if (import.meta.env.DEV && options.has('creek') && options.has('build')) {
    player.position.set(10.5, elevation(10.5, 235.5), 235.5);
    player.rotation.y = yaw = -Math.PI / 2;
    pitch = .28;
    updateWood(150);
    return;
  }
  if (infectedDemo || (import.meta.env.DEV && new URLSearchParams(location.search).has('build'))) {
    player.position.set(10.5, elevation(10.5, 82.5), 82.5);
    player.rotation.y = yaw = 0;
    pitch = .18;
    if (!infectedDemo) updateWood(150);
    return;
  }
  if (options.has('creek')) {
    const x = creekX(237) - 6.5;
    player.position.set(x, elevation(x, 237), 237);
    player.rotation.y = yaw = -.75;
    pitch = .25;
    return;
  }
  if (new URLSearchParams(location.search).has('forest')) {
    player.position.set(0, elevation(0, 237), 237);
    player.rotation.y = yaw = 0;
    pitch = .09;
    return;
  }
  if (options.get('city') === 'market') {
    player.position.set(city.x - 9, .08, city.z - 1);
    player.rotation.y = yaw = .85;
    pitch = .035;
    return;
  }
  if (options.has('city')) {
    player.position.set(cityStart.front, 0, cityStart.z + 5);
    player.rotation.y = yaw = 0;
    pitch = -.07;
    return;
  }
  if (new URLSearchParams(location.search).get('apartment') === '17') {
    player.position.set(pilot.x, 0, pilot.z + 13);
    player.rotation.y = yaw = 0;
    pitch = -.04;
    return;
  }
  let spawn = spawnPoints[Math.floor(spawnRandom() * spawnPoints.length)] || [0, 0];
  if (spawn === lastSpawn && spawnPoints.length > 1) {
    spawn = spawnPoints[(spawnPoints.indexOf(spawn) + 1) % spawnPoints.length];
  }
  lastSpawn = spawn;
  const [x, z] = spawn;
  player.position.set(x, elevation(x, z), z);
  const nearest = houseLots.reduce((best, house) => Math.hypot(x - house.x, z - house.z) <
    Math.hypot(x - best.x, z - best.z) ? house : best);
  yaw = Math.atan2(x - nearest.x, z - nearest.z);
  player.rotation.y = yaw;
  pitch = .16;
  parkNearPlayer();
}
function reset() {
  lighting.restore();
  car.setCondition(100);
  pendingSupply = null;
  playerAction?.supply?.removeFromParent();
  playerAction = null;
  deathTime = 0;
  airborne = false;
  verticalSpeed = landing = 0;
  velocity.setScalar(0);
  doorMotion = null;
  mounted = null;
  player.rotation.set(0, 0, 0);
  playCharacterClip(player, 'Idle');
  for (const vehicle of vehicles) parkVehicle(vehicle, vehicle.stop.x, vehicle.stop.z, vehicle.stop.yaw);
  for (const { mesh } of [...zombies, ...corpses]) removeZombieMesh(mesh);
  zombies.length = 0;
  corpses.length = 0;
  for (const site of population) { site.active = false; site.dead = false; }
  for (const structure of structures.values()) {
    if (structure.chest) scene.remove(structure.group);
    else removeGeometryGroup(structure.group);
    if (structure.marker) mapBuildings.splice(mapBuildings.indexOf(structure.marker), 1);
    for (const bounds of structure.bounds) walls.splice(walls.indexOf(bounds), 1);
  }
  wallCells.clear();
  walls.forEach(indexWall);
  structures.clear();
  campsites.clear();
  annexes.clear();
  buildHistory.length = 0;
  for (const entry of [...doors, ...builtDoors]) {
    unboard(entry);
    entry.nextHit = 0;
  }
  builtDoors.length = 0;
  activeChest = null;
  for (let i = chests.length - 1; i >= 0; i--) {
    const chest = chests[i];
    if (chest.built) chests.splice(i, 1);
    else {
      chest.salvaged = false;
      chest.contents = [...chest.initial];
      chest.lid.rotation.x = 0;
    }
  }
  forest.resetTrees();
  setBuildMode(null);
  updateWood(-wood);
  noticeEl.textContent = '';
  health = MAX_HEALTH; score = 0; wave = 1; populationTick = 0;
  lastBite = -Infinity;
  biteFlash.style.opacity = 0;
  wearPack(null);
  bag.restore();
  inventoryPanel.reset();
  equipped = null;
  placePlayer();
  updateWeapon();
  Object.assign(vitals, freshVitals());
  if (inventoryDemo) stockPreview();
  showVitals();
  for (const item of lootItems) {
    item.taken = false;
    item.mesh.visible = true;
  }
  for (const house of doors) setDoor(house, false);
  updateHealth();
  scoreEl.textContent = score; waveEl.textContent = wave;
}
const worldLink = document.querySelector('#new-world');
const nextWorld = new URL(location.href);
nextWorld.searchParams.set('seed', crypto.getRandomValues(new Uint32Array(1))[0].toString(36));
worldLink.href = nextWorld.href;
document.querySelector('#world-seed').textContent = worldSeed;
const seedInput = document.querySelector('#seed-input');
document.querySelector('#seed-form').addEventListener('submit', event => {
  event.preventDefault();
  const value = seedInput.value.trim();
  if (!value || value === worldSeed) return;
  nextWorld.searchParams.set('seed', value);
  location.assign(nextWorld.href);
});
const startButton = document.querySelector('#start');
startButton.addEventListener('click', () => {
  if (health <= 0) {
    if (account) return location.reload();
    reset();
  }
  resumeGame();
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === renderer.domElement && !openMenu) {
    playing = true;
    resumeCarAudio();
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
  if (event.target.id === 'seed-input' || event.target.closest?.('#profile-dialog, #credits, #enlist')) return;
  if (devTools && (playing || openMenu) && event.code === 'F2') {
    event.preventDefault();
    if (event.repeat) return;
    if (openMenu === 'map' && devTools.active) resumeGame();
    else if (openMenu === 'map') devTools.open(true);
    else showMenu('map', true);
    return;
  }
  if (openMenu === 'map' && devTools?.active && event.code === 'Tab') return;
  if (openMenu === 'map' && event.target.closest?.('#dev-panel') && event.code !== 'Escape') return;
  if ((buildMode || openMenu === 'build') && event.code === 'KeyZ' && !event.ctrlKey && !event.metaKey) {
    if (!event.repeat) {
      undoBuild();
      if (openMenu === 'build') fillBuildMenu();
    }
    return;
  }
  if (openMenu === 'inventory' && inventoryPanel.handleKey(event)) return;
  if ((playing || openMenu) && ['KeyI', 'Tab', 'KeyM', 'KeyB'].includes(event.code)) {
    event.preventDefault();
    if (event.repeat) return;
    const name = { KeyI: 'inventory', Tab: 'inventory', KeyM: 'map', KeyB: 'build' }[event.code];
    if (openMenu === name) resumeGame();
    else showMenu(name);
    return;
  }
  if (openMenu === 'storage' && (event.code === 'Escape' || event.code === 'KeyE')) {
    if (!event.repeat) resumeGame();
    return;
  }
  if (openMenu && event.code === 'Escape') {
    openMenu = null;
    menu.classList.add('hidden');
    showPause();
    return;
  }
  if (!playing) return;
  keys[event.code] = true;
  if (event.repeat) return;
  if (event.code === 'Space') {
    event.preventDefault();
    jump();
  }
  if (event.code === 'KeyE') interact();
  if (event.code === 'KeyV' && !mounted && !playerAction && !doorMotion && !airborne && !buildMode &&
      meleeSwing === null && velocity.lengthSq() < .01) playCharacterClip(player, 'Wave', true);
  if (event.code === 'KeyH') useCamp();
  if (event.code === 'KeyT' && mounted?.vehicle.car) repairCar();
  if (event.code === 'KeyL') lighting.toggle(mounted?.vehicle.car ? car : null);
  if (event.code === 'KeyF') reinforceDoor();
  if (event.code === 'KeyG' && !playerAction && !mounted && !buildMode && !doorMotion && !airborne) {
    const gain = salvageChest(interactionTarget().chest);
    if (gain) {
      updateWood(gain);
      setNotice('salvagedWood', gain);
    }
  }
  if (buildMode && /^Digit[0-9]$/.test(event.code)) {
    setBuildMode(buildTypes[(Number(event.code.slice(-1)) + 9) % 10]);
    return;
  }
  if (event.code === 'Digit1' || event.code === 'Digit2') {
    const axes = event.code === 'Digit2';
    const choices = inventory.filter(id => axes ? meleeTimings[id]?.axe : id === 'knife' || id.startsWith('KN'));
    if (choices.length) equip(choices[(choices.indexOf(equipped) + 1) % choices.length]);
  }
  if (event.code === 'Digit3') equip('bat');
  if (event.code === 'Digit4') equip('crowbar');
  if ((event.code === 'Digit5' || event.code === 'Digit6') &&
      !playerAction && !mounted && !airborne && !doorMotion && meleeSwing === null) {
    const type = bag.shortcuts[event.code === 'Digit5' ? 0 : 1];
    if (type && useSupply(inventory.indexOf(type))) animateSupply();
  }
  if (buildMode && event.code === 'KeyP') setBuildMode('annex');
  if (buildMode && event.code === 'KeyR') buildRotation = (buildRotation + 1) % 4;
  if (buildMode && event.code === 'KeyX') setBuildMode(null);
});
document.addEventListener('keyup', event => { keys[event.code] = false; });
function resumeCarAudio() {
  if (playing && mounted?.vehicle.car && !document.hidden) carAudio.enter();
}
window.addEventListener('blur', () => {
  clearKeys();
  carAudio.leave();
});
window.addEventListener('focus', resumeCarAudio);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) carAudio.leave();
  else resumeCarAudio();
});
document.addEventListener('mousedown', event => {
  if (event.button !== 0 || !playing || playerAction || airborne || mounted || doorMotion || document.pointerLockElement !== renderer.domElement) return;
  if (buildMode) {
    tryBuild();
    return;
  }
  if (meleeTimings[equipped] && meleeSwing === null) meleeSwing = 0;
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
const cameraBounds = new THREE.Box3();
function obstacleDistance(ray, padding = 0) {
  let distance = Infinity;
  for (const wall of nearbyWalls(ray.origin.x, ray.origin.z)) {
    const bounds = padding ? cameraBounds.copy(wall).expandByScalar(padding) : wall;
    if (ray.intersectBox(bounds, obstacleHit)) distance = Math.min(distance, ray.origin.distanceTo(obstacleHit));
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
    if (distance - tree.radius > 1.55 || distance >= nearest || dx * forward.x + dz * forward.z < distance * .72) continue;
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
  const tree = meleeTimings[equipped]?.axe ? treeTarget(forward) : null;
  if (!tree) return zombie;
  const treeDistance = Math.hypot(tree.x - player.position.x, tree.z - player.position.z);
  return zombie && zombie.mesh.position.distanceTo(player.position) < treeDistance ? zombie : { tree };
}
function updateMelee(dt, forward) {
  const timing = meleeTimings[equipped];
  if (!timing) return;
  const swinging = !timing.stab;
  const hand = player.userData.characterRig?.hand;
  const tool = heldTools[equipped];
  function followGrip() {
    if (!hand || !tool.visible) return;
    if (!tool.userData.grip) {
      hand.getWorldQuaternion(toolGrip).invert();
      tool.userData.grip = toolGrip.clone().multiply(player.getWorldQuaternion(new THREE.Quaternion())).multiply(fieldTools[equipped] ? fieldGrip : gripFacing);
    }
    alignHeldTool(tool, knifeArm, hand, tool.userData.grip);
  }
  if (meleeSwing === null) {
    knifeArm.rotation.set(swinging ? .24 : 1.05, 0, -.15);
    knifeArm.position.z = .04;
    poseHeldTool(player, 0, 0);
    followGrip();
    return;
  }
  const previous = meleeSwing;
  if (previous === 0) {
    const target = meleeTarget(forward);
    chopTree = target?.tree;
    const attack = chopTree ? 'Chop' : swinging ? 'Slash' : 'Stab';
    const clip = player.userData.characterRig?.clips.get(attack);
    playCharacterClip(player, attack, true, clip ? clip.duration / timing.duration : 1);
    const point = target?.mesh?.position || (target?.tree && new THREE.Vector3(target.tree.x, target.tree.y, target.tree.z));
    if (point) {
      const offset = point.clone().sub(player.position).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw);
      meleeAim = Math.atan2(-(offset.x - knifeArm.position.x), -offset.z);
    } else {
      meleeAim = -.12;
    }
  }
  meleeSwing += dt;
  const chopping = chopTree && player.userData.characterRig?.name === 'Chop';
  const duration = timing.duration;
  const impact = chopping ? duration * .26 : timing.impact;
  const reach = meleeSwing <= impact
    ? THREE.MathUtils.smoothstep(meleeSwing, .045, impact)
    : 1 - THREE.MathUtils.smoothstep(meleeSwing, impact + .04, duration);
  const windup = Math.sin(Math.PI * THREE.MathUtils.clamp(meleeSwing / impact, 0, 1)) * (swinging ? 1 : .25);
  knifeArm.rotation.set((swinging ? .24 + reach * 1.6 : 1.05 + reach * .52) - windup * .9,
    meleeAim * reach, -.15 * (1 - reach) - windup * .26);
  knifeArm.position.z = THREE.MathUtils.lerp(.07, -.36, reach);
  if (!chopping) poseHeldTool(player, reach, windup);
  else {
    // Close the last fraction of a step through the usual collision checks.
    const dx = chopTree.x - player.position.x, dz = chopTree.z - player.position.z;
    const range = Math.hypot(dx, dz);
    const gap = range - chopTree.radius - 1.14;
    if (gap > 0 && previous < impact && velocity.lengthSq() < .04 && !airborne) {
      moveOnGround(player.position, chopStep.set(dx, 0, dz).setLength(Math.min(gap, dt * 1.85)));
    }
    chopPoint.set(chopTree.x, player.position.y + 1.02, chopTree.z);
    chopPoint.addScaledVector(chopStep.set(dx, 0, dz).normalize(), -chopTree.radius - .5);
    reachHandle(player, chopPoint, reach);
  }
  followGrip();
  if (chopping && hand) {
    const angle = Math.atan2(player.position.x - chopTree.x, player.position.z - chopTree.z);
    chopRotation.setFromEuler(chopAngles.set(.06, angle, Math.PI / 2, 'YXZ'));
    knifeArm.getWorldQuaternion(toolGrip).invert();
    tool.quaternion.slerp(toolGrip.multiply(chopRotation), reach);
  }
  if (previous < impact && meleeSwing >= impact) {
    const target = meleeTarget(forward);
    if (target?.tree) {
      if (target.tree !== chopTree || Math.hypot(chopTree.x - player.position.x,
        chopTree.z - player.position.z) - chopTree.radius > 1.32) return;
      if (forest.cutTree(target.tree, player.position)) {
        updateWood(3);
        setNotice('woodCollected');
      }
    } else if (target) {
      damageZombie(target, timing.damage ?? 2);
    }
  }
  if (meleeSwing >= duration) meleeSwing = null;
}

// Called after each accepted movement step, including reverse travel.
function hitInfected(vehicle) {
  const speed = Math.abs(vehicle.speed);
  const sign = Math.sign(vehicle.speed);
  const fx = -Math.sin(vehicle.yaw) * sign, fz = -Math.cos(vehicle.yaw) * sign;
  const center = vehicle.root.position;
  for (let i = zombies.length - 1; i >= 0; i--) {
    const zombie = zombies[i], p = zombie.mesh.position;
    const dx = p.x - center.x, dz = p.z - center.z;
    const ahead = dx * fx + dz * fz, side = dz * fx - dx * fz;
    if (Math.abs(ahead) > 2.75 || Math.abs(side) > 1.55) {
      zombie.carContact = false;
      continue;
    }
    if (speed < 1 || ahead < 0 || ahead > 2.44 || Math.abs(side) > 1.29 ||
        zombie.carContact || zombie.flight || Math.abs(p.y - elevation(p.x, p.z)) > .95) continue;

    zombie.carContact = true;
    carAudio.impact(speed, true);
    zombie.biteTime = 0;
    const mass = zombie.site?.kind === 'brute' ? 1.35 : 1;
    const impulse = Math.min(16, speed) / mass;
    const lateral = (side < 0 ? -1 : 1) * (3 + impulse * .42);
    const forward = impulse * .84;
    zombie.flight = {
      vx: fx * forward - fz * lateral, vz: fz * forward + fx * lateral,
      vy: 1.2 + impulse * .24, ground: p.y, lift: 0
    };
    const damage = speed >= 17 ? 4 : speed >= 12 ? 3 : speed >= 8 ? 2 : speed >= 3 ? 1 : 0;
    damageZombie(zombie, damage);
    zombie.stunned = animationTime + .6 + impulse * .035;
    const loss = Math.ceil(speed * speed * mass / 32);
    vehicle.setCondition(vehicle.condition - loss);
    setNotice(vehicle.condition ? (zombie.hp <= 0 ? 'carKill' : 'carHit') : 'carDisabled', loss);
    if (!vehicle.condition) break;
  }
}

// The same ballistic motion continues through a fatal hit and the death animation.
function advanceFlight(actor, dt) {
  const f = actor.flight, p = actor.mesh.position;
  const steps = Math.max(1, Math.ceil(Math.hypot(f.vx, f.vz) * dt / .16));
  const tick = dt / steps;
  for (let i = 0; i < steps; i++) {
    const x = p.x + f.vx * tick, z = p.z + f.vz * tick;
    const floor = walkingHeight(x, z, f.ground);
    if (Math.max(Math.abs(x), Math.abs(z)) >= worldLimit - .4 || atCliff(x, z) ||
        Math.abs(floor - f.ground) > .45 || blocked(x, z, .32, floor)) {
      f.vx = f.vz = 0;
    } else {
      p.x = x;
      p.z = z;
      f.lift += f.ground - floor;
      f.ground = floor;
    }
    f.lift += f.vy * tick - 4.905 * tick * tick;
    f.vy -= 9.81 * tick;
    p.y = f.ground + Math.max(0, f.lift);
    if (f.lift <= 0 && f.vy <= 0) {
      actor.flight = null;
      break;
    }
  }
}

function damageZombie(zombie, damage) {
  zombie.hp -= damage;
  if (zombie.hp > 0) {
    zombie.biteTime = 0;
    zombie.stunned = animationTime + .38;
    playCharacterClip(zombie.mesh, 'Hit', true);
    return;
  }
  zombies.splice(zombies.indexOf(zombie), 1);
  if (zombie.site) { zombie.site.dead = true; zombie.site.active = false; }
  const { mesh } = zombie;
  mesh.visible = true;
  mesh.rotation.reorder('YXZ');
  playCharacterClip(mesh, 'Death', true);
  corpses.push({ mesh, flight: zombie.flight, age: 0, base: mesh.position.y, startLean: mesh.rotation.x, side: randomFor('fall:' + population.indexOf(zombie.site))() < .5 ? -1 : 1 });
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
    if (corpse.flight) {
      advanceFlight(corpse, dt);
      corpse.base = corpse.mesh.position.y;
    }
    const fall = Math.min(corpse.age / FALL_DURATION, 1);
    const drop = fall * fall;
    const { mesh } = corpse;
    if (mesh.userData.characterRig?.clips.has('Death')) {
      sampleCharacterPose(mesh.userData.characterRig, dt);
      mesh.position.y = corpse.base - THREE.MathUtils.smoothstep(corpse.age, 8, 9) * .75;
      continue;
    }
    mesh.rotation.x = THREE.MathUtils.lerp(corpse.startLean, -Math.PI / 2, drop);
    mesh.rotation.z = corpse.side * Math.sin(fall * Math.PI) * .12;
    mesh.position.y = corpse.base + drop * .25 - THREE.MathUtils.smoothstep(corpse.age, 8, 9) * .75;
    mesh.userData.arms[0].rotation.x = -1.1 * (1 - fall);
    mesh.userData.arms[1].rotation.x = -1.1 * (1 - fall);
    mesh.userData.limbs[0].rotation.x = -Math.sin(fall * Math.PI) * .65;
    mesh.userData.limbs[1].rotation.x = -Math.sin(fall * Math.PI) * .33;
  }
}

let deathTime = 0;
function bitePlayer() {
  if (devTools?.protected) return;
  lastBite = animationTime;
  health = Math.max(0, health - BITE_DAMAGE);
  updateHealth();
  if (health > 0) {
    if (!playerAction && !mounted && !doorMotion && !airborne && meleeSwing === null && velocity.lengthSq() < .1) {
      playCharacterClip(player, 'Hit', true);
    }
    return;
  }

  playing = false;
  carAudio.leave();
  playerAction?.supply?.removeFromParent();
  playerAction = null;
  for (const tool of Object.values(heldTools)) tool.visible = false;
  clearKeys();
  document.exitPointerLock();
  setBuildMode(null);
  if (mounted?.vehicle.quad || mounted?.vehicle.car) {
    const { vehicle } = mounted;
    parkVehicle(vehicle, player.position.x, player.position.z, vehicle.yaw);
    mounted = null;
  }
  screen = 'death';
  playCharacterClip(player, 'Death', true);
  deathTime = 1.7;
}
const clock = new THREE.Timer();
let shoulderBlend = 0, cameraBoom = 4.65;
const drawMinimap = createMinimap(document.querySelector('#minimap'), forest, mapBuildings, vehicles);
const cameraRay = new THREE.Ray();
const surfaceObjects = [];
const undergroundRoots = new Set([
  player, sky, ...stations.flatMap(s => [s.entry, s.platform]), ...lootItems.map(item => item.mesh), ...chests.map(c => c.group),
]);

// Keep simulation and streaming intact while excluding street geometry from both render passes.
const platformFog = new THREE.FogExp2(0x142d33, .036);
function renderUnderground() {
  const metro = player.position.y < -7;
  const surfaceFog = scene.fog;
  const surfaceIntensity = daylight.intensity;
  if (metro) {
    scene.fog = platformFog;
    daylight.intensity = .93;
    sun.visible = false;
  }
  for (const root of scene.children) {
    if (root.visible && !root.isLight && root !== bunkerRoom.model && root !== buildGhost && !root.userData.construction && !undergroundRoots.has(root)) {
      root.visible = false;
      surfaceObjects.push(root);
    }
  }
  try {
    renderer.render(scene, camera);
  } finally {
    if (metro) {
      scene.fog = surfaceFog;
      daylight.intensity = surfaceIntensity;
      sun.visible = true;
    }
    for (const root of surfaceObjects) root.visible = true;
    surfaceObjects.length = 0;
  }
}
const pursuit = new THREE.Vector3();
const lookDirection = new THREE.Vector3();
const groundProbe = new THREE.Vector3();
const cameraAim = new THREE.Vector3();
const view = new THREE.Frustum();
const projection = new THREE.Matrix4();
const actorBounds = new THREE.Sphere(new THREE.Vector3(), 1.85);
const toolGrip = new THREE.Quaternion();
const chopPoint = new THREE.Vector3(), chopStep = new THREE.Vector3();
const chopRotation = new THREE.Quaternion(), chopAngles = new THREE.Euler();
const fieldGrip = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.43, -.65, .18));
const gripFacing = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.16, .08, .24));
let needsRender = true;
function update(timestamp) {
  requestAnimationFrame(update);
  clock.update(timestamp);
  const dt = Math.min(clock.getDelta(), .05);
  if (deathTime > 0) {
    sampleCharacterPose(player.userData.characterRig, dt);
    deathTime = Math.max(0, deathTime - dt);
    needsRender = true;
    if (!deathTime) {
      updateStartScreen();
      overlay.classList.remove('hidden');
    }
  }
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
    lighting.advance(dt);
    if (pendingSupply) animateSupply();
    const moving = !playerAction && !mounted && !doorMotion && movement.lengthSq() > 0;
    const stationStair = metroStair(player.position.x, player.position.z, player.position.y);
    const hospitalStair = clinicStairs(player.position.x, player.position.z);
    const stair = stationStair || hospitalStair || farmSteps(player.position.x, player.position.z) || stairwell(player.position.x, player.position.z);
    const onDock = loadingHeight(player.position.x, player.position.z) !== null;
    const onSteps = !!stair || onDock || (Math.abs(player.position.x - pilot.stairs.center) < pilot.stairs.width / 2 &&
      player.position.z > pilot.stairs.start - .4 && player.position.z < pilot.stairs.end + .4);
    const crouching = keys.KeyC && !airborne && !mounted && meleeSwing === null && !buildMode;
    const { running, pace } = advanceVitals(vitals, dt, moving, Boolean(keys.ShiftLeft) && !onSteps && !crouching,
      Boolean(mounted && Math.abs(mounted.vehicle.speed) > .5));
    showVitals();
    if (playerAction) {
      advanceAction(dt);
      if (!playing) return;
    } else if (mounted) {
      updateMountedVehicle(dt);
    } else if (doorMotion) {
      advanceDoor(dt);
    } else {
      const depth = creekDepth(player.position.x, player.position.z);
      const wading = depth && !airborne ? THREE.MathUtils.smoothstep(waterLevel(player.position.x, player.position.z) - player.position.y, 0, .52) : 0;
      const targetSpeed = (crouching ? 1.05 : onSteps ? 2.1 : running ? 6.2 : 3.45) * pace * (1 - .53 * wading);
      const beforeX = player.position.x, beforeZ = player.position.z;
      movement.normalize().multiplyScalar(targetSpeed);
      velocity.lerp(movement, 1 - Math.exp(-(airborne ? 4 : moving ? 11 : 18) * dt));
      if (velocity.lengthSq() < .0025) velocity.setScalar(0);
      if (velocity.lengthSq()) moveOnGround(player.position, movement.copy(velocity).multiplyScalar(dt));
      updateJump(dt);
      const dx = player.position.x - beforeX, dz = player.position.z - beforeZ;
      const speed = Math.hypot(dx, dz) / Math.max(dt, .001);
      const jogging = speed > 3.85;
      if (meleeSwing !== null || buildMode) player.rotation.y = yaw;
      else if (speed > .15) turnPlayer(Math.atan2(-dx, -dz), dt, 17);
      const cadence = THREE.MathUtils.clamp(speed / (jogging ? 5.25 : 2.7), .48, 1.38);
      if (crouching && !landing && !player.userData.characterRig.oneShot) {
        playCharacterClip(player, speed > .15 ? 'Crouch' : 'CrouchIdle');
        sampleCharacterPose(player.userData.characterRig, dt);
      } else if (!updateCharacterModel(player, dt, speed > .15 && !airborne, jogging, cadence, airborne, landing, speed, vitals.exhausted)) {
        animatePerson(player, speed > .15, animationTime, dt, false, jogging);
      }
      if (onSteps && !airborne) {
        if (onDock) liftFeet(player, (z, x) => loadingHeight(x, z) ?? 0);
        else if (hospitalStair) liftFeet(player, z => clinicGround + .18 * THREE.MathUtils.clamp(Math.ceil((hospital.z + 3 - z) / .3), 0, 20));
        else if (stationStair) liftFeet(player, z => -.07 - .2 * THREE.MathUtils.clamp(Math.floor((stationStair.z + 5 - z) * 4), 0, 59));
        else liftFeet(player, stair ? z => -.09 - .18 * THREE.MathUtils.clamp(Math.floor((stair.z + 5 - z) * 4), 0, 19)
          : pilot.stairs.treadHeight);
      }
      poseMovement(player, dt, speed, velocity, airborne, verticalSpeed, landing);
      updateMelee(dt, forward);
    }
    if (noticeUntil < animationTime) noticeEl.textContent = '';
    forest.advanceFelling(dt);
    updateCorpses(dt);
    biteFlash.style.opacity = Math.max(0, 1 - (animationTime - lastBite) / .35);
    houseLamp.intensity = 0;
    for (const house of houses) {
      const dx = Math.abs(player.position.x - house.x);
      const dz = Math.abs(player.position.z - house.z);
      house.decor.visible = dx < 27 && dz < 27;
      house.upper.visible = dx < 27 && dz < 27;
      const detailed = house.roofReady() && dx * dx + dz * dz < 92 ** 2;
      for (const part of house.details) part.visible = detailed;
      house.proxy.visible = !detailed && dx * dx + dz * dz < 205 ** 2;
      const indoors = dx < 3.9 && dz < 3.9;
      house.roof.visible = detailed && !indoors;
      if (indoors) {
        houseLamp.position.set(house.x, (player.position.y > STOREY - .1 ? STOREY : 0) + 2.4, house.z);
        houseLamp.intensity = 12;
      }
    }
    interaction.classList.toggle('riding', Boolean(mounted));
    if (playerAction || doorMotion) {
      interaction.textContent = '';
    } else if (mounted) {
      interaction.textContent = mounted.phase === 'Ride'
        ? t(mounted.vehicle.car ? 'drivingCar' : 'driving', Math.round(Math.abs(mounted.vehicle.speed) * 3.6)) : '';
      if (mounted.vehicle.car) {
        interaction.textContent += ' · ' + t('carCondition', car.condition);
        if (car.condition < 100 && !car.speed) interaction.textContent += t('carRepairHint');
      }
    } else if (buildMode) {
      const { x, z, y, rotation, issue, pier } = buildSite(buildMode);
      const cost = buildPieces[buildMode].cost;
      buildGhost.visible = issue !== 'needWindowWall' && issue !== 'needExterior';
      buildGhost.position.set(x, y, z);
      buildGhost.rotation.y = rotation;
      ghostMaterial.color.setHex(!issue && wood >= cost ? 0xbce98c : 0xf78770);
      interaction.textContent = wood < cost ? t('woodCost', cost) : t(issue || (pier ? 'deckReady' : 'buildReady'));
    } else {
      const { door: nearDoor, chest, loot: nearLoot } = interactionTarget();
      const tree = meleeTimings[equipped]?.axe && treeTarget(forward);
      const action = metroAction(player.position);
      const hatch = bunkerAction(player.position);
      const vehicle = nearbyVehicle();
      interaction.textContent = hatch ? 'E · ' + t(hatch) : stationStair && !stationStair.ready ? t('metroWait')
        : action ? 'E · ' + t(action.key, action.other?.code)
        : chest ? 'E · ' + t(chest.built ? 'storage' : 'lootChest') + (chest.contents.length ? '' : ' · ' + t('empty'))
        : nearDoor ? 'E · ' + t(nearDoor.open ? 'closeDoor' : 'openDoor')
        : nearLoot ? (pickupMessage(nearLoot.type) || 'E · ' + t('take', t(nearLoot.type)))
        : vehicle ? 'E · ' + t(vehicle.car ? 'mountCar' : 'mountQuad') : tree ? t('treeProgress', tree.hits) : '';
      if (nearDoor && !nearDoor.open && !hatch && !action) {
        if (nearDoor.boards) interaction.textContent = t('unboard', nearDoor.strength);
        else interaction.textContent += t('boardDoor');
      }
      if (chest && !chest.built && !chest.contents.length && !chest.salvaged) interaction.textContent += t('looseBoards');
      if (nearbyCamp()) interaction.textContent += (interaction.textContent ? '   ·   ' : '') + t('restHere');
    }
    populationTick -= dt;
    if (populationTick <= 0) {
      updatePopulation();
      populationTick = .55;
    }
    const playerBelow = underground(player.position);
    for (const zombie of zombies) {
      const { mesh, site } = zombie;
      if ((site.y < -7) !== playerBelow) continue;
      if (zombie.flight) {
        advanceFlight(zombie, dt);
        updateCharacterModel(mesh, dt, false);
        continue;
      }
      const direction = pursuit.copy(player.position).sub(mesh.position);
      direction.y = 0;
      const distance = direction.length();
      const canReachPlayer = Math.abs(mesh.position.y - player.position.y) < .95;
      const noise = mounted && Math.abs(mounted.vehicle.speed) > 6 ? 13 : 0;
      const chasing = !inBunker(player.position.x, player.position.z, player.position.y) &&
        (zombie.alertUntil > animationTime || distance < strains[site.kind].range + Math.min(7, wave - 1) + noise || zombie.biteTime > 0);
      zombie.elapsed += dt;
      if (!chasing && distance > 38 && zombie.elapsed < .12) continue;
      const tick = zombie.elapsed;
      zombie.elapsed = 0;
      if (zombie.stunned > animationTime) {
        updateCharacterModel(mesh, tick, false);
        continue;
      }
      if (site.kind === 'howler' && chasing && distance > 3 && distance < 23 &&
          !(zombie.cooldown > animationTime) && clearMeleePath(mesh.position, player.position)) {
        zombie.cooldown = animationTime + 16;
        zombie.stunned = animationTime + .8;
        playCharacterClip(mesh, 'Idle_Attack', true, .8);
        for (const other of zombies) {
          if (other.mesh.position.distanceToSquared(mesh.position) < 38 ** 2) other.alertUntil = animationTime + 9;
        }
        setNotice('horde');
        continue;
      }
      if (!chasing && site) {
        const angle = animationTime * .17 + site.phase;
        direction.set(site.x + Math.cos(angle) * 6 - mesh.position.x, 0,
          site.z + Math.sin(angle) * 6 - mesh.position.z);
      }
      const moving = direction.lengthSq() > (chasing ? 1.15 ** 2 : .8 ** 2) && zombie.biteTime <= 0;
      if (direction.lengthSq() > .001) mesh.lookAt(mesh.position.x + direction.x, mesh.position.y, mesh.position.z + direction.z);
      const water = onBridge(mesh.position.x, mesh.position.z) ? 0 : creekDepth(mesh.position.x, mesh.position.z);
      const speed = zombie.speed * (chasing ? 1 : .55) * (1 - .79 * THREE.MathUtils.smoothstep(water, .12, .66));
      const startX = mesh.position.x, startZ = mesh.position.z;
      if (moving) {
        direction.normalize().multiplyScalar(speed * tick);
        // Keep each group on its own level, including while the player uses the stairs.
        if (!metroStair(mesh.position.x + direction.x, mesh.position.z + direction.z, mesh.position.y))
          moveOnGround(mesh.position, direction);
      }
      const travel = Math.hypot(mesh.position.x - startX, mesh.position.z - startZ);
      const stepping = travel > .04 * tick;
      if (chasing && canReachPlayer && !stepping && zombie.biteTime <= 0 && assaultDoor(zombie)) continue;
      const pace = stepping ? THREE.MathUtils.clamp(travel / (tick * 1.12 * mesh.scale.z), .25, 1.55) : 1;
      if (!updateCharacterModel(mesh, tick, stepping, false, pace)) {
        animatePerson(mesh, stepping, animationTime + zombie.speed, tick, true);
      }
      if (zombie.biteTime > 0) {
        zombie.biteTime -= dt;
        const lunge = Math.sin((1 - Math.max(0, zombie.biteTime) / BITE_WINDUP) * Math.PI / 2);
        if (!mesh.userData.characterRig) mesh.rotateX(lunge * .38);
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
        playCharacterClip(mesh, 'Idle_Attack', true);
      }
    }
  }
  const pivot = cameraRay.origin.copy(player.position);
  pivot.y += mounted ? 1.76 : 1.54;
  // Follow the road grade while preserving free look around the vehicle.
  const viewPitch = mounted?.vehicle.car
    ? THREE.MathUtils.clamp(pitch + car.root.rotation.x * Math.cos(yaw - car.yaw) * .8, -1.25, 1.25)
    : pitch;
  const flat = Math.cos(viewPitch);
  lookDirection.set(-Math.sin(yaw) * flat, -Math.sin(viewPitch), -Math.cos(yaw) * flat);
  const edge = Math.max(Math.abs(pilot.x - pivot.x), Math.abs(pilot.z - pivot.z));
  const below = farmBasement(player.position.x, player.position.z, player.position.y) || cellarAt(player.position.x, player.position.z, player.position.y);
  const sheltered = updateShelters(player.position);
  const inMetro = underground(player.position);
  const onPlatform = player.position.y < -7;
  updateSites?.(player.position);
  const belowHatch = inBunker(pivot.x, pivot.z, player.position.y);
  const undergroundOnly = belowHatch || onPlatform || (inMetro && player.position.y < -2.4 && lookDirection.z < -.55);
  showPlatform(player.position);
  const nearFarm = !below && farmInside(pivot.x, pivot.z);
  const inHome = nearFarm || insideSites(pivot.x, pivot.z) || belowHatch || inMetro || insideOutpost(pivot.x, pivot.z) ||
    below || sheltered || cityFloorAt(pivot.x, pivot.z, player.position.y) !== null;
  shoulderBlend = THREE.MathUtils.damp(shoulderBlend, inHome ? 1 : 1 - THREE.MathUtils.smoothstep(edge, 9, 12), 9, dt);
  const offset = mounted?.vehicle.car ? 0 : inMetro ? .2 : .85 - .47 * shoulderBlend;
  camera.position.copy(pivot).addScaledVector(lookDirection, mounted?.vehicle.car ? -7.8 : mounted ? -5.7 : -4.65 + shoulderBlend * 2.35);
  camera.position.x += Math.cos(yaw) * offset;
  camera.position.z -= Math.sin(yaw) * offset;
  cameraRay.direction.subVectors(camera.position, pivot);
  const cameraLength = cameraRay.direction.length();
  cameraRay.direction.divideScalar(cameraLength);
  const safe = Math.max(.06, Math.min(cameraLength, obstacleDistance(cameraRay, inMetro ? .12 : 0) - .22));
  cameraBoom = Math.min(safe, THREE.MathUtils.damp(cameraBoom, safe, 11, dt));
  let limit = cameraBoom;
  const cameraFloor = (x, z) => workshopFloor(x, z) ?? farmFloor(x, z, player.position.y) ?? loadingHeight(x, z) ?? metroFloor(x, z, player.position.y) ??
    (onPlatform || inBunker(x, z, player.position.y) ? player.position.y : shelterFloor(x, z, player.position.y) ?? elevation(x, z));
  const stride = inMetro ? .09 : .22;
  for (let distance = stride; distance < limit + stride; distance += stride) {
    cameraRay.at(Math.min(distance, limit), groundProbe);
    if (groundProbe.y < cameraFloor(groundProbe.x, groundProbe.z) + .26) {
      limit = Math.max(.06, distance - stride);
      break;
    }
  }
  cameraRay.at(limit, camera.position);
  player.visible = !mounted?.vehicle.car && limit > .58;
  camera.lookAt(cameraAim.copy(camera.position).add(lookDirection));
  sky.position.copy(camera.position);
  const pilotDistance = (pilot.x - player.position.x) ** 2 + (pilot.z - player.position.z) ** 2;
  pilot.decor.visible = pilotDistance < 44 ** 2;
  if (pilotDistance < 128) {
    const level = player.position.y > 1.6 ? STOREY : 0;
    const lightX = THREE.MathUtils.clamp(player.position.x, pilot.x - 5, pilot.x + 5);
    houseLamp.position.set(lightX, level + 2.65, pilot.z + (player.position.z > pilot.z ? 4 : -4));
    houseLamp.intensity = 21;
  }
  if (!exportingVillage) {
    updateModels(player.position);
    updateFarmDetails(player.position);
    for (const group of localScenery) group.visible = group.position.distanceToSquared(player.position) < 145 ** 2;
  }
  updateBlocks(player.position);
  if (Math.abs(pivot.x - workshop.x) < 8 && Math.abs(pivot.z - workshop.z) < 12) {
    const outside = pivot.z > workshop.z + 2;
    houseLamp.position.set(workshop.x - .75, 2.43, workshop.z + (outside ? 4.25 : .15));
    houseLamp.intensity = outside ? 15 : 13;
  } else if (inHome) {
    houseLamp.position.set(pivot.x, player.position.y + (nearFarm ? 1.85 : 2.5), pivot.z);
    if (inHospital(pivot.x, pivot.z)) houseLamp.position.y = player.position.y + 2.68;
    houseLamp.intensity = inMetro ? 17 : below?.farm ? 12 : below || insideOutpost(pivot.x, pivot.z) ? 24 : nearFarm ? 7 : 13;
  }
  for (const chest of chests) {
    const p = chest.group.position;
    chest.group.visible = p.distanceToSquared(player.position) < 48 ** 2 &&
      (p.y < -7) === onPlatform && inBunker(p.x, p.z, p.y) === belowHatch;
  }
  for (const item of lootItems) {
    const mesh = item.mesh;
    const distance = mesh.position.distanceToSquared(player.position);
    mesh.visible = !item.taken && distance < 32 ** 2 &&
      (!undergroundOnly || belowHatch || mesh.position.y < -7) &&
      (inBunker(mesh.position.x, mesh.position.z, mesh.position.y) === belowHatch);
    if (mesh.visible && !mesh.parent) {
      mesh.add(item.variant || lootModel(assets, item.type));
      scene.add(mesh);
    } else if (mesh.parent && (item.taken || distance > 42 ** 2)) {
      scene.remove(mesh);
      mesh.clear();
    }
  }
  skyline.visible = !onPlatform && Math.abs(camera.position.x - city.x) < city.halfWidth + 185 &&
    Math.abs(camera.position.z - city.z) < city.halfDepth + 185;
  pilot.shell.visible = pilot.door.hinge.visible = pilotDistance < 195 ** 2;
  camera.updateMatrixWorld();
  view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const { mesh } of zombies) {
    actorBounds.center.copy(mesh.position).y += 1;
    mesh.visible = inMetro === undergroundRoots.has(mesh) && view.intersectsSphere(actorBounds);
    if (mesh.visible) updateInfectedDetail(mesh, camera.position.distanceToSquared(mesh.position));
  }
  for (const vehicle of vehicles) {
    vehicle.root.visible = !undergroundOnly && vehicle.root.position.distanceToSquared(camera.position) < 100 ** 2;
    if (vehicle.root.visible && vehicle.loadFrame) {
      vehicle.loadFrame();
      vehicle.loadFrame = null;
    }
  }
  forest.updateCreek?.(animationTime, player.position);
  if (!undergroundOnly) forest.updateDetail(camera.position, camera, view);
  lighting.draw(player.position, mounted?.vehicle.car ? car : null);
  car.reflect(sky.material.uniforms.daylight.value);
  if (playing) drawMinimap(player.position, yaw, below, animationTime);
  if (undergroundOnly) renderUnderground();
  else renderer.render(scene, camera);
}
window.addEventListener('resize', () => {
  needsRender = true;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  updateRenderScale();
  renderer.setSize(innerWidth, innerHeight);
});
function snapshot() {
  return captureWorld({
    player: { position: player.position.toArray(), yaw, pitch, inventory, backpack, equipped, health,
      wood, score, wave, vitals, mounted: !!mounted, airborne, survivor, carCondition: car.condition, lighting: lighting.save(), bagLayout: bag.save() },
    vehicles, structures, history: buildHistory, loot: lootItems, trees: forest.trees,
    chests, doors, population,
  });
}

function resumeWorld(save) {
  const saved = restoreWorld(save, {
    loot: lootItems, population, chests, doors, history: buildHistory,
    tree(index, hits) {
      const tree = forest.trees[index];
      for (let i = 0; i < hits; i++) forest.cutTree(tree);
    },
    door(door, [open, swing, strength, hits]) {
      door.swing = swing;
      setDoor(door, open);
      if (strength) boardDoor(door, strength);
      door.hits = hits;
    },
    build(site, history) {
      const previous = site.type === 'window' && history.find(h => h.key === site.key && h.previous)?.previous;
      createStructure(previous ? {...site, type: previous} : site);
      const piece = structures.get(site.key);
      if (previous) fitWindow(piece);
      if (!site.level && site.type === 'floor') forest.clearPlot(site.x, site.z, BUILD_TILE / 2 + .3);
      return piece;
    },
    park(i, x, z, angle) {
      // Legacy saves stored five fixed cycles and one per town before the ATV.
      const index = save.vehicles.length > 2 ? i - (5 + towns.length) : i;
      if (vehicles[index]) parkVehicle(vehicles[index], x, z, angle);
    },
  });
  car.setCondition(Number.isFinite(saved.carCondition) ? saved.carCondition : 100);
  wearPack(saved.backpack);
  bag.restore(saved.inventory, saved.bagLayout);
  equipped = saved.equipped;
  updateWood(saved.wood);
  score = saved.score;
  wave = saved.wave;
  scoreEl.textContent = score;
  waveEl.textContent = wave;
  if (saved.health > 0) {
    health = saved.health;
    Object.assign(vitals, saved.vitals);
    lighting.restore(saved.lighting);
    player.position.fromArray(saved.position);
    const p = player.position;
    if (saved.airborne) p.y = walkingHeight(p.x, p.z, p.y);
    if (saved.mounted || touchesCar(p.x, p.z, p.y) || blocked(p.x, p.z, .35, p.y)) {
      const free = [1.25, -1.25, 2, -2, 3, -3].find(dx => canWalkAt(p.x + dx, p.z, p.y));
      if (free) p.x += free;
      else placePlayer();
    }
    player.rotation.y = yaw = saved.yaw;
    pitch = saved.pitch;
  }
  showVitals();
  updateWeapon();
  updateHealth();
  startLabel.textContent = 'Continue';
}
placePlayer();
if (inventoryDemo) stockPreview();
if (account?.state) resumeWorld(account.state);
progress(5, 'Loading your surroundings…');
if (!exportingVillage) await updateModels(player.position);
updateWood(0);
startButton.disabled = false;
update();
welcome({
  initial: survivor, model: characterKit[0], account,
  spawn(choice, model) {
    if (model !== characterKit[0]) {
      // Keep the player object, inventory, held items and map references intact.
      const old = player.userData.characterRig;
      wornPack?.removeFromParent();
      old.suit.removeFromParent();
      release(old.model);
      const actor = new THREE.Group();
      addCharacterModel(actor, model, false);
      const rig = actor.userData.characterRig;
      player.add(rig.suit);
      player.userData.characterRig = rig;
      characterKit[0] = model;
      wearPack(backpack);
      for (const tool of Object.values(heldTools)) delete tool.userData.grip;
    }
    survivor = choice;
    dress(player.userData.characterRig.model, survivor.finish);
    document.getElementById('survivor-tag').textContent = survivor.name;
    needsRender = true;
    startSaving(snapshot);
    resumeGame();
  },
});
if (inventoryDemo) {
  document.getElementById('spawn-note').textContent =
    'Inventory preview · Press I to inspect your pack. Use 5 for water or 6 for a bandage.';
}
