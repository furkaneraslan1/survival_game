import { districtLayout, settlement, randomFor, terrainProfile, approachBend } from './generation.mjs';
import { valleys, valleyAt, fallsClearing, streamX, streamWidth, groveStart, groveEnd } from './valleys.mjs';
import { forestZone, soilBlend, roadCode, visits } from './terrain-regions.mjs';
import { regionTexture } from './region-textures.js';
import { workshop, garages } from './workshop-site.js';
import { planFarms, cellars, farmSteps } from './farm-homes.js';
import { addCreek, atCliff, creekDepth, creekWidth, creekX, falls, ledges, nearFalls, riverTerrain, riverZ, waterLevel } from './creek.js';
import { stations } from './metro.js';
import { nearSites, northGrade, forestGrade } from './sites.js';
import { nearOutpost } from './selected-models.js';
import { nearShelter, shelters, stairwell, lodges } from './shelters.js';
import meadowUrl from './assets/meadow.webp?url';
import normalUrl from './assets/soil-normal.webp?url';
import { firstRegionalTree, nearbyGrove, groundCover, trunkRadii } from './woodland.js';
import * as THREE from 'three';

export const worldLimit = 1800;
export const city = districtLayout.city;
export const woods = { id: 'woods', x: 0, z: 237 };
// These sites follow the naturally level strips on either side of the road.
const forestCamps = [[-730, -245], [715, -196], [-675, 250], [755, 220]];
export const clearings = [[43, 228], [-43, 174], [-43, 310], ...ledges, ...forestCamps];
function inClearing(x, z) {
  if (Math.abs(x - workshop.x) < 7 && Math.abs(z - workshop.z - 4) < 9) return true;
  if (Math.abs(x - garages.x) < 8 && Math.abs(z - garages.z + 2) < 10) return true;
  return clearings.some(([cx, cz]) => (x - cx) ** 2 + (z - cz) ** 2 < 13 ** 2);
}

export function inCity(x, z) {
  return Math.abs(x - city.x) < city.halfWidth + 6 && Math.abs(z - city.z) < city.halfDepth + 6;
}
const roadWidth = 6.1;
export function roadCenter(z) {
  return 6 * Math.sin(z / 24) + 3 * Math.sin(z / 40);
}

export function districtCenter(side, z) {
  return side * (43 + 4 * Math.cos(z / 24) + 3 * Math.sin(z / 17));
}

export const farmSite = { x: 31, z: 66, scale: .72 };
const outerTowns = [
  { id: 'cedar', style: 'upland', x: -940, z: -924, connection: -830 },
  { id: 'eastwatch', style: 'mill', x: 940, z: -854, connection: -944 },
  { id: 'willow', style: 'orchard', x: -940, z: 863, connection: 945 },
  { id: 'redhill', style: 'upland', x: 940, z: 926, connection: 825 },
].map(t => settlement(t));
export const towns = [
  { id: 'pinecross', style: 'upland', x: -149, z: -126, connection: -52 },
  { id: 'eastgate', style: 'orchard', x: 149, z: 132, connection: 91 },
  { id: 'mill', style: 'mill', x: -244, z: 290, connection: 236 },
  { id: 'ridge', style: 'upland', x: -463, z: -492, connection: -438 },
  { id: 'haven', style: 'mill', x: 481, z: -523, connection: -556 },
  { id: 'grove', style: 'orchard', x: -455, z: 527, connection: 472 },
  { id: 'quarry', style: 'upland', x: 496, z: 486, connection: 530 },
  ...outerTowns,
  { id: 'firbank', style: 'mill', x: -1450, z: -1510, connection: -1420 },
  { id: 'saltmarsh', style: 'orchard', x: 1490, z: -1390, connection: -1480 },
  { id: 'foxden', style: 'upland', x: -1500, z: 1420, connection: 1510 },
  { id: 'sunvale', style: 'orchard', x: 1440, z: 1530, connection: 1450 },
].map(t => outerTowns.includes(t) ? t : settlement(t));
export const bikeStops = [
  { x: 6, z: -424, yaw: 0, mountain: true },
  { x: -15, z: 507, yaw: 0, mountain: true },
  { x: 10, z: 3, yaw: -Math.PI / 2 },
  { x: city.x + 5, z: city.z + 91, yaw: 0 },
  { x: city.x - 5, z: city.z - 5, yaw: Math.PI },
  ...towns.map(({ x, z }) => ({ x: x + 4.8, z: z + 5, yaw: 0 })),
];
export function insideFarm(x, z, margin = 0) {
  return x > farmSite.x - 17 - margin && x < farmSite.x + 8 + margin &&
    z > farmSite.z - 13 - margin && z < farmSite.z + 18 + margin;
}

function sampleRoute(from, to, path) {
  const steps = Math.ceil(Math.abs(to - from) / 2);
  return Array.from({ length: steps + 1 }, (_, i) => path(THREE.MathUtils.lerp(from, to, i / steps)));
}

export const roads = [{ highway: true, width: roadWidth, points: sampleRoute(-108, 1580, z => [roadCenter(z), z]) }];
for (const side of [-1, 1]) {
  roads.push({ width: 4.4, points: sampleRoute(-52, 52, z => [districtCenter(side, z), z]) });
  for (const z of [-48, side < 0 ? 4 : 2, 48]) {
    const start = roadCenter(z), end = districtCenter(side, z);
    roads.push({ width: 4.2, points: sampleRoute(start, end, x => [
      x, z + 4 * Math.sin(Math.PI * (x - start) / (end - start)),
    ]) });
  }
}
roads.push({ highway: true, width: 8, points: sampleRoute(-108, city.z + 96, z =>
  [THREE.MathUtils.lerp(city.x, roadCenter(-108), (z - city.z - 96) / (-204 - city.z)), z]) });
roads.push({ highway: true, width: 7, points: sampleRoute(-1580, city.z - city.halfDepth, z =>
  [THREE.MathUtils.lerp(city.x, roadCenter(z), THREE.MathUtils.smoothstep(city.z - city.halfDepth - z, 0, 60)), z]) });
for (let x = -city.halfWidth; x <= city.halfWidth; x += city.block) {
  roads.push({ urban: true, width: 8, points: sampleRoute(-city.halfDepth - 4, city.halfDepth + 4, d => [city.x + x, city.z + d]) });
}
for (let z = -city.halfDepth; z <= city.halfDepth; z += city.block) {
  roads.push({ urban: true, width: 8, points: sampleRoute(-city.halfWidth - 4, city.halfWidth + 4, x => [city.x + x, city.z + z]) });
}
roads.push({ width: 5, points: sampleRoute(-388, city.z - 96, z => [THREE.MathUtils.lerp(-53, city.x - 64, (z + 388) / (city.z + 292)), z]) });
roads.push({ width: 4, points: sampleRoute(-24, 26, x => [x, 451]) });
const farmTrail = new THREE.SplineCurve([[districtCenter(1, 52), 52], [41, 56], [40, 61.5], [36, 64], [30.65, 64.3]]
  .map(([x, z]) => new THREE.Vector2(x, z)));
roads.push({
  width: 2.35,
  points: farmTrail.getPoints(14).map(({ x, y }) => [x, y]),
});
// Link the outer villages along each flank without forcing a return to the city.
function outerRoadX(side, z) {
  const t = THREE.MathUtils.smoothstep(z, outerTowns[side].z + 35, outerTowns[side + 2].z - 35);
  return outerTowns[side].x + 65 * Math.sin(t * Math.PI * 4);
}
for (const side of [0, 1]) {
  roads.push({ width: 5.6, points: sampleRoute(outerTowns[side].z + 35, outerTowns[side + 2].z - 35,
    z => [outerRoadX(side, z), z]) });
}
// Continue the four existing rural main streets out to the perimeter road.
const links = towns.filter(t => Math.abs(t.x) > 400 && Math.abs(t.x) < 700);
for (const { x, z } of links) {
  roads.push({ width: 5, points: sampleRoute(x + Math.sign(x) * 31, outerRoadX(Number(x > 0), z), px => [px, z]) });
}
// Allow 12 m of road bend and a 27 m shoulder beyond either endpoint.
for (const town of towns) {
  town.gradeMin = Math.min(town.z - 62, town.connection - 39);
  town.gradeMax = Math.max(town.z + 62, town.connection + 39);
}
const bends = new Map(towns.map(t => [t, approachBend(t.id)]));
function townRoadZ(town, x) {
  const start = roadCenter(town.connection);
  const outskirts = town.x - Math.sign(town.x) * 34;
  const t = THREE.MathUtils.clamp((x - start) / (outskirts - start), 0, 1);
  return THREE.MathUtils.lerp(town.connection, town.z, t) + bends.get(town)(t);
}
// Continue the north and south village streets to the new cross-country routes.
const extensions = outerTowns.map(({ x, z }) => {
  const target = towns.find(t => Math.abs(t.x) > 1200 && x * t.x > 0 && z * t.z > 0);
  const end = townRoadZ(target, x);
  roads.push({ width: 5, points: sampleRoute(z + Math.sign(z) * 35, end, pz => [x, pz]) });
  return { x, min: Math.min(z, end), max: Math.max(z, end) };
});
for (const town of towns) {
  const { x, z, connection } = town;
  roads.push({ width: 6.6, points: sampleRoute(roadCenter(connection), x, px => [px, townRoadZ(town, px)]) });
  for (const lane of [x - 24, x, x + 24]) {
    roads.push({ width: 5.2, points: sampleRoute(z - 35, z + 35, pz => [lane, pz]) });
  }
  for (const pz of [z - 26, z, z + 26]) {
    roads.push({ width: 4.5, points: sampleRoute(x - 31, x + 31, px => [px, pz]) });
  }
}

export const houseLots = [
  [-1, -31, 11, ['bandage'], 'cottage'],
  [1, -30, 13, ['axe'], 'workshop'],
  [-1, -12, 13, ['knife'], 'cottage'],
  [-1, 16, 13, ['smallPack'], 'farmhouse'],
  [1, 27, 13, ['bandage'], 'cottage'],
  [-1, 34, 19, [], 'workshop'],
  [-1, -39, 8, ['bandage'], 'farmhouse', true],
  [1, -18, 8, [], 'workshop', true],
  [1, 35, 8, ['smallPack'], 'cottage', true],
].map(([laneSide, z, offset, loot, layout, district], homeId) => {
  const lane = district ? districtCenter(laneSide, z) : roadCenter(z);
  const side = district ? -laneSide : laneSide;
  return { homeId, x: lane + side * offset, z, side, lane, loot, layout, district };
});
for (const [index, town] of towns.entries()) {
  for (const [laneOffset, offsetZ, side, loot, layout] of [
    [-24, -13, 1, ['medkit', 'food'], 'workshop'],
    [-24, 13, 1, ['bandage'], 'cottage'],
    [0, -14, 1, ['knife', 'food'], 'cottage'],
    [0, 15, -1, ['largePack', 'medkit'], 'farmhouse'],
    [24, -13, -1, ['axe', 'salvage'], 'workshop'],
    [24, 14, 1, [index ? 'medkit' : 'salvage', 'food'], 'cottage'],
  ]) {
    const lane = town.x + laneOffset;
    // Opposite eight-metre houses share the 24 m strip between parallel streets.
    const setback = laneOffset === 24 && side === 1 ? 9 : 7.5;
    const plans = {
      upland: ['farmhouse', 'workshop', 'cottage', 'farmhouse', 'cottage', 'farmhouse'],
      mill: ['workshop', 'farmhouse', 'workshop', 'cottage', 'workshop', 'cottage'],
      orchard: ['cottage', 'cottage', 'farmhouse', 'cottage', 'workshop', 'cottage'],
    };
    const slot = (laneOffset / 24 + 1) * 2 + Number(offsetZ > 0);
    const homeId = 9 + 6 * index + slot;
    houseLots.push({ town: town.id, x: lane + side * setback, z: town.z + offsetZ, side, lane, loot,
      homeId, layout: plans[town.style][slot] ?? layout, district: true });
  }
}

planFarms(towns, houseLots);
export const ruinLots = [
  [26, -37, 'knife', true],
  [31, 13, 'axe', false],
  [-32, -22, 'largePack', true],
  [districtCenter(-1, 24) + 8, 24, 'bandage', false],
];
export const marketSquare = { x: 18, z: -4, width: 16, depth: 13 };

// Bridge decks use the road's existing width. Terrain keeps its submerged
// bed underneath so the surface and movement use independent heights.
const crossings = new Map();
const crossingKey = (x, z) => Math.floor(x / 16) * 1000 + Math.floor(z / 16);
for (const { points, width } of roads) {
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1], [endX, endZ] = points[i];
    if (!creekDepth(x, z) && !creekDepth(endX, endZ)) continue;
    const dx = endX - x, dz = endZ - z;
    const span = { x, z, dx, dz, lengthSq: dx * dx + dz * dz, radiusSq: (width / 2 + .55) ** 2 };
    for (const a of [-16, 0, 16]) for (const b of [-16, 0, 16]) {
      const key = crossingKey(x + a, z + b);
      if (!crossings.has(key)) crossings.set(key, []);
      crossings.get(key).push(span);
    }
  }
}
export function onBridge(x, z) {
  const spans = crossings.get(crossingKey(x,z));
  if (!spans) return false;
  for (const span of spans) {
    const a = x - span.x, b = z - span.z;
    const t = THREE.MathUtils.clamp((a * span.dx + b * span.dz) / span.lengthSq, 0, 1);
    if ((a - t * span.dx) ** 2 + (b - t * span.dz) ** 2 <= span.radiusSq) return true;
  }
  return false;
}
export function elevation(x, z) {
  return onBridge(x, z) && creekDepth(x, z) ? waterLevel(x, z) + .12 : terrainHeight(x, z);
}
const ridges = terrainProfile();
function terrainHeight(x, z) {
  const depth = creekDepth(x, z);
  if (depth) return riverTerrain(x, z, 0) - depth;
  const main = THREE.MathUtils.smoothstep(Math.abs(x - roadCenter(z)), 28, 85);
  const district = THREE.MathUtils.smoothstep(Math.abs(x - districtCenter(Math.sign(x), z)), 27, 65);
  let grade = THREE.MathUtils.smoothstep(Math.max(Math.abs(x - city.x) - city.halfWidth, Math.abs(z - city.z) - city.halfDepth), 10, 56);
  if (Math.abs(x) > 400) {
    for (const camp of forestCamps) {
      const distance = Math.max(Math.abs(x - camp[0]), Math.abs(z - camp[1]));
      grade = Math.min(grade, THREE.MathUtils.smoothstep(distance, 18, 42));
    }
    for (const link of links) {
      if (Math.abs(z - link.z) > 25 || (x - link.x) * Math.sign(link.x) < 0) continue;
      const beyond = Math.abs(x) - Math.abs(outerRoadX(Number(x > 0), link.z));
      grade = Math.min(grade, THREE.MathUtils.smoothstep(Math.max(beyond, Math.abs(z - link.z)), 6, 25));
    }
  }
  if (Math.abs(x) > 840) {
    for (const link of extensions) {
      if (x * link.x > 0 && z >= link.min && z <= link.max)
        grade = Math.min(grade, THREE.MathUtils.smoothstep(Math.abs(x - link.x), 6, 25));
    }
    const side = Number(x > 0);
    if (z >= outerTowns[side].z && z <= outerTowns[side + 2].z)
      grade = Math.min(grade, THREE.MathUtils.smoothstep(Math.abs(x - outerRoadX(side, z)), 6, 25));
  }
  for (const town of towns) {
    if (z < town.gradeMin || z > town.gradeMax) continue;
    grade = Math.min(grade, THREE.MathUtils.smoothstep(Math.max(Math.abs(x - town.x), Math.abs(z - town.z)), 44, 62));
    if ((x - roadCenter(town.connection)) * Math.sign(town.x) > -5 &&
        (x - town.x) * Math.sign(town.x) < 7) {
      grade = Math.min(grade, THREE.MathUtils.smoothstep(Math.abs(z - townRoadZ(town, x)), 5, 27));
    }
  }
  const yard = Math.max(Math.abs(x - garages.x), Math.abs(z - garages.z + 2));
  grade *= THREE.MathUtils.smoothstep(yard, 13, 21);
  if (Math.abs(Math.abs(x) - 343) < 90) {
    for (const hut of lodges) {
      const distance = Math.max(Math.abs(x - hut.x), Math.abs(z - hut.z));
      grade = Math.min(grade, THREE.MathUtils.smoothstep(distance, 16, 44));
    }
  }
  const height = northGrade(x, z) * grade * main * district * ridges(x, z);
  return forestGrade(x, z) * riverTerrain(x, z, height);
}

export function surface(color, detail = 'grain', repeat = 1) {
  const paintRandom = randomFor('texture:' + color + detail);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 128, 128);
  if (detail === 'brick' || detail === 'roof') {
    const height = detail === 'brick' ? 16 : 32;
    ctx.fillStyle = '#292a2766';
    for (let y = 0; y < 128; y += height) {
      ctx.fillRect(0, y, 128, 2);
      for (let x = (y / height % 2) * 16; x < 128; x += 32) ctx.fillRect(x, y, 2, height);
    }
  }
  if (detail === 'planks') {
    ctx.fillStyle = '#211d185d';
    for (let y = 0; y < 128; y += 12) {
      ctx.fillRect(0, y, 128, 1);
      ctx.fillRect((y * 7) % 128, y, 1, 12);
    }
  }
  if (detail === 'soil') {
    for (let i = 0; i < 180; i++) {
      const radius = 2 + paintRandom() * 11, x = paintRandom() * 128, y = paintRandom() * 128;
      const patch = ctx.createRadialGradient(x, y, 0, x, y, radius);
      patch.addColorStop(0, i % 2 ? '#b8a57535' : '#332f1f48');
      patch.addColorStop(1, '#00000000');
      ctx.fillStyle = patch;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  }
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = i % 2 ? '#151b162d' : '#eddfc321';
    ctx.fillRect(paintRandom() * 128, paintRandom() * 128, 1 + paintRandom() * 3, 1 + paintRandom() * 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  return new THREE.MeshStandardMaterial({ map, roughness: .95 });
}

export function addLandscape(scene, assets, templates) {
  let updateCreek;
  const grass = templates ? new THREE.MeshStandardMaterial({ roughness: .95 }) : surface('#939871', 'soil', 36);
  grass.vertexColors = true;
  let roadSurface;
  if (templates) {
    const loader = new THREE.TextureLoader();
    const soils = ['SO01', 'SO02', 'SO03'].map(regionTexture);
    grass.map = loader.load(meadowUrl);
    grass.normalMap = loader.load(normalUrl);
    grass.normalScale.set(.46, .46);
    grass.map.colorSpace = THREE.SRGBColorSpace;
    for (const map of [grass.map, grass.normalMap]) {
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(30, 30);
      map.anisotropy = 4;
    }
    updateCreek = addCreek(scene);
    roadSurface = new Map(['RD01', 'RD02', 'RD03'].map(code => {
      const map = regionTexture(code);
      const material = new THREE.MeshStandardMaterial({
        name: code, map, bumpMap: map, bumpScale: .022, roughness: .94,
      });
      return [code, material];
    }));
    grass.onBeforeCompile = shader => {
      shader.uniforms.moss = { value: soils[0] };
      shader.uniforms.clay = { value: soils[1] };
      shader.uniforms.litter = { value: soils[2] };
      shader.vertexShader = 'attribute vec3 biome; varying vec3 blend; varying vec2 terrainXZ;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n terrainXZ = position.xz; blend = biome;');
      shader.fragmentShader = 'varying vec3 blend; varying vec2 terrainXZ; uniform sampler2D moss, clay, litter;\n' +
        shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          vec2 p = terrainXZ;
          float patches = sin(p.x * .36 + sin(p.y * .5)) + cos(p.y * .42 - p.x * .21);
          float dirt = smoothstep(-1.45, 1.55, patches);
          vec3 earth = texture2D(moss, p * .25).rgb * blend.x
            + texture2D(clay, p * .23).rgb * blend.y
            + texture2D(litter, p * .26).rgb * blend.z;
          float slope = abs(inverseTransformDirection(normalize(vNormal), viewMatrix).y);
          float exposed = max(.54 + .42 * dirt, max(.86 * blend.z, 1. - smoothstep(.45,.8,slope)));
          diffuseColor.rgb = mix(diffuseColor.rgb * 1.65, earth, exposed);`);
    };
  }
  const shade = new THREE.Color();
  const meadow = new THREE.Color('#bec597');
  const scrub = new THREE.Color('#8d9a76');
  const dryGrass = new THREE.Color('#c6b58c');
  // Shared edge coordinates and slope normals prevent seams between culled tiles.
  const terrain = new Map();
  function terrainTile(row, col) {
    // Refine only the three tiles along the creek. Keep stair cuts on the original grid.
    const steps = col === 0 && row >= 0 && row <= 2 ? 120 : 60;
    const land = new THREE.PlaneGeometry(150, 150, steps, steps).rotateX(-Math.PI / 2);
    land.translate((col + .5) * 150, 0, (row + .5) * 150);
    const { position, normal } = land.attributes;
    const colors = [];
    const biome = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    land.setAttribute('biome', biome);
    const camps = forestCamps.filter(([x, z]) => Math.abs(x - (col + .5) * 150) < 220 &&
      Math.abs(z - (row + .5) * 150) < 220);
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      let grove = 0;
      for (const [cx, cz] of camps) {
        grove = Math.max(grove, 1 - THREE.MathUtils.smoothstep(Math.hypot(x - cx, z - cz), 85, 140));
      }
      biome.setXYZ(i, ...soilBlend(x, z, grove));
      position.setY(i, terrainHeight(x, z));
      normal.setXYZ(i, terrainHeight(x - 1, z) - terrainHeight(x + 1, z), 2,
        terrainHeight(x, z - 1) - terrainHeight(x, z + 1));
      const patch = .5 + .23 * Math.sin(x * .053 + z * .071) + .21 * Math.cos(z * .115 - x * .085);
      const dry = THREE.MathUtils.smoothstep(Math.sin(x * .035 - z * .067), .05, .93);
      shade.copy(meadow).lerp(scrub, patch).lerp(dryGrass, dry * .75);
      shade.multiplyScalar(1 - .78 * THREE.MathUtils.smoothstep(creekDepth(x, z), 0, .26));
      colors.push(shade.r, shade.g, shade.b);
    }
    // Remove complete grid cells only where actual descending stairs replace the soil.
    const entrances = stations.filter(s => Math.floor(s.x / 150) === col && Math.floor(s.z / 150) === row);
    if (templates && (entrances.length || cellars.some(c => Math.floor(c.x / 150) === col &&
        c.z < (row + 1) * 150 && c.z + 5 > row * 150) || shelters.some(s => s.cellar && Math.floor(s.x / 150) === col &&
        s.z < (row + 1) * 150 && s.z + 5 > row * 150))) {
      const indices = [];
      for (let i = 0; i < land.index.count; i += 6) {
        const a = land.index.getX(i);
        const cx = position.getX(a) + 75 / steps, cz = position.getZ(a) + 75 / steps;
        if (farmSteps(cx, cz) || stairwell(cx, cz) || entrances.some(s => Math.abs(cx - s.x) < 3 && cz > s.z - 3.25 && cz < s.z + 6.25)) continue;
        for (let j = 0; j < 6; j++) indices.push(land.index.getX(i + j));
      }
      land.setIndex(indices);
    }
    land.normalizeNormals();
    land.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const ground = new THREE.Mesh(land, grass);
    ground.receiveShadow = true;
    scene.add(ground);
    return ground;
  }
  const extent = Math.ceil(worldLimit / 150) + 1;
  function streamTerrain(position) {
    const keep = new Set();
    const reach = templates ? 4 : extent;
    const centerRow = Math.floor(position.z / 150), centerCol = Math.floor(position.x / 150);
    for (let row = Math.max(-extent, centerRow - reach); row <= Math.min(extent - 1, centerRow + reach); row++)
      for (let col = Math.max(-extent, centerCol - reach); col <= Math.min(extent - 1, centerCol + reach); col++) {
      const d = Math.hypot(Math.max(0, Math.abs((col + .5) * 150 - position.x) - 75),
        Math.max(0, Math.abs((row + .5) * 150 - position.z) - 75));
      const key = row * 100 + col;
      if (templates && d > (terrain.has(key) ? 435 : 380)) continue;
      keep.add(key);
      if (!terrain.has(key)) terrain.set(key, terrainTile(row, col));
      terrain.get(key).visible = !templates || d < 375;
    }
    for (const [key, tile] of terrain) if (!keep.has(key)) {
      scene.remove(tile);
      tile.geometry.dispose();
      terrain.delete(key);
    }
  }
  if (!templates) streamTerrain({ x: 0, z: 0 });
  addFieldRows(scene);

  function addRoadLayer(extraWidth, height, material) {
    // Cull distant stretches as a unit without breaking UVs at tile borders.
    const tiles = new Map();
    for (const [roadIndex, { points, width }] of roads.entries()) {
      const code = roadCode(roads[roadIndex]);
      if (!code) continue;
      const top = material instanceof Map;
      const pavement = top ? material.get(code) : material;
      let length = 0, previous;
      for (let i = 0; i < points.length; i++) {
        const [x, z] = points[i];
        const before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
        const dx = after[0] - before[0], dz = after[1] - before[1];
        const size = Math.hypot(dx, dz);
        const half = width / 2 + extraWidth;
        if (i) length += Math.hypot(x - before[0], z - before[1]);
        const key = (top ? code : 'base') + ':' + (Math.floor(x / 256) * 100 + Math.floor(z / 256));
        if (!tiles.has(key)) tiles.set(key, { vertices: [], uv: [], faces: [], pavement });
        const tile = tiles.get(key);
        const { vertices, uv, faces } = tile;
        if (previous && previous !== tile) {
          vertices.push(...previous.vertices.slice(-6));
          uv.push(...previous.uv.slice(-4));
        }
        previous = tile;
        const index = vertices.length / 3;
        for (const side of [-1, 1]) {
          const edgeX = x + side * dz / size * half;
          const edgeZ = z - side * dx / size * half;
          const roadY = creekDepth(edgeX, edgeZ) ? waterLevel(edgeX, edgeZ) + .12 : elevation(edgeX, edgeZ);
          vertices.push(edgeX, roadY + height + (roadIndex % 10) * .002, edgeZ);
          // A single road pattern spans the carriageway, including its centre line.
          uv.push(side === -1 ? 0 : top ? 1 : width / 2, length / (top ? width : 2));
        }
        if (i) faces.push(index - 2, index, index - 1, index - 1, index, index + 1);
      }
    }
    for (const { vertices, uv, faces, pavement } of tiles.values()) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setIndex(faces);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, pavement);
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }
  addRoadLayer(.64, .025, surface('#756c57'));
  addRoadLayer(0, .05, roadSurface ?? surface('#686557', 'soil'));
  const transform = new THREE.Object3D();
  const roadCells = new Map();
  const cellKey = (x, z) => Math.floor(x / 16) * 1000 + Math.floor(z / 16);
  for (const { points, width } of roads) for (const [px, pz] of points) {
    for (const dx of [-16, 0, 16]) for (const dz of [-16, 0, 16]) {
      const key = cellKey(px + dx, pz + dz);
      if (!roadCells.has(key)) roadCells.set(key, []);
      roadCells.get(key).push({ px, pz, half: width / 2 });
    }
  }
  const roadClearance = (x, z, margin) => !inCity(x, z) && !roadCells.get(cellKey(x, z))?.some(
    ({ px, pz, half }) => Math.abs(px - x) < half + margin && Math.abs(pz - z) < half + margin);
  const nearHomes = (x, z) => towns.some(town => Math.abs(x - town.x) < 44 && Math.abs(z - town.z) < 39) || Math.abs(z) < 46 && (
    Math.abs(x - roadCenter(z)) < 34 || Math.abs(x - districtCenter(Math.sign(x), z)) < 15
  );
  const insideLot = (x, z) => houseLots.some(lot => Math.abs(x - lot.x) < (lot.model ? 7.5 : 4.3) && Math.abs(z - lot.z) < (lot.model ? 7.5 : 4.3)) ||
    cellars.some(c => Math.abs(x - c.x) < 2 && Math.abs(z - c.z - 2.5) < 3) ||
    ruinLots.some(([rx, rz]) => Math.abs(x - rx) < 3.8 && Math.abs(z - rz) < 3.3) ||
    (Math.abs(x - marketSquare.x) < marketSquare.width / 2 && Math.abs(z - marketSquare.z) < marketSquare.depth / 2);

  const arrivals = Object.values(visits);
  const vegetation = [];
  const regions = new Map();
  const species = [assets.tree_pineTallA_detailed, assets.tree_pineTallB_detailed, assets.tree_oak];
  const groveCenters = [[-76, -60], [-44, -67], [65, -53], [-70, 52], [37, 65], [72, 64],
    [-105, -147], [-185, -99], [-190, -172], [113, 163], [187, 95], [181, 170]];
  const treeCells = new Map();
  const cellSize = 12;
  const cutTrees = new Set();
  const existingTrees = 24500;
  const treeCount = existingTrees + valleys.length * 720;
  const random = randomFor('forest');
  for (let i = 0; i < treeCount; i++) {
    let x, z, attempts = 0;
    do {
      const [gx, gz] = groveCenters[i % groveCenters.length];
      if (++attempts > 80) {
        // A new road may leave too little space for the assigned grove.
        x = (random() - .5) * (worldLimit - 10) * 2;
        z = (random() - .5) * (worldLimit - 10) * 2;
      } else if (i >= existingTrees) {
        const v = valleys[i % valleys.length];
        const d = groveStart + random() * (groveEnd - groveStart);
        x = streamX(v, d) + (i % 2 ? -1 : 1) * (streamWidth(d) * 1.35 + 1.4 + random() ** 1.5 * 46);
        z = v.z + d;
      } else if (i < 360) {
        x = gx + (random() - .5) * 44;
        z = gz + (random() - .5) * 42;
      } else if (i < 1610) {
        const theta = random() * Math.PI * 2;
        const radius = Math.sqrt(random()) * (1 + .13 * Math.sin(5 * theta) + .08 * Math.cos(9 * theta));
        x = woods.x + radius * Math.cos(theta) * 144;
        z = woods.z + radius * Math.sin(theta) * 105;
      } else if (i >= 5500 && i < 5810) {
        x = 107 + random() * 271;
        z = riverZ(x) + (random() - .5) * 112;
      } else if (i >= 11300 && i < 13300) {
        const [cx, cz] = forestCamps[i % forestCamps.length];
        const angle = random() * Math.PI * 2, radius = 15 + Math.sqrt(random()) * 115;
        x = cx + Math.cos(angle) * radius;
        z = cz + Math.sin(angle) * radius;
      } else if (i >= 2400) {
        const edge = i < 13300 ? 1200 : worldLimit;
        const start = i < 13300 ? 365 : 1200;
        const border = start + random() * (edge - start - 10);
        const along = (random() - .5) * (edge - 10) * 2;
        const side = (i % 4 < 2 ? 1 : -1) * border;
        x = i % 2 ? side : along;
        z = i % 2 ? along : side;
      } else {
        x = (i % 2 ? 1 : -1) * (215 + random() * 176);
        z = (random() - .5) * 770;
      }
    } while (nearSites(x, z) || nearOutpost(x, z) || nearShelter(x, z) || inClearing(x, z) || nearHomes(x, z) || insideFarm(x, z, 3) || !roadClearance(x, z, 4) || treesNear(x, z, 3.2).length);
    const y = elevation(x, z);
    const size = .66 + random() * .62;
    const patch = Math.sin(x / 21) * Math.cos(z / 17);
    const kind = random() < (z > 140 ? .35 : .56) + patch * .32 ? 2 : i % 2;
    const valley = valleyAt(x, z);
    if (valley && fallsClearing(valley, x, z)) continue;
    if (arrivals.some(([a, b]) => Math.abs(a - x) < 2 && Math.abs(b - z) < 2)) continue;
    if (creekDepth(x, z) > .015 || nearFalls(x, z) || Math.hypot(x - (creekX(237) - 6.5), z - 237) < 1.5) continue;
    const cell = Math.floor(x / cellSize) + ',' + Math.floor(z / cellSize);
    if (!treeCells.has(cell)) treeCells.set(cell, []);
    const tree = { x, y, z, size, hits: 0 };
    treeCells.get(cell).push(tree);
    const region = (Math.floor(x / 80) * 100 + Math.floor(z / 80)) * 3 + kind;
    tree.kind = kind;
    tree.species = kind === 2 ? 2 + (i % 3) : kind;
    if (templates && i % 4 === 0) tree.species = kind === 2 ? 6 : 5;
    const zone = forestZone(x, z);
    if (templates && zone >= 0) tree.species = firstRegionalTree + zone;
    tree.radius = size * trunkRadii[tree.species];
    if (!regions.has(region)) regions.set(region, []);
    regions.get(region).push(tree);
  }
  for (const trees of regions.values()) {
    const { geometry, material } = species[trees[0].kind];
    const mesh = templates ? null : new THREE.InstancedMesh(geometry, material, trees.length);
    trees.forEach((tree, index) => {
      const { x, y, z, size, kind } = tree;
      Object.assign(tree, { mesh, index });
      const spread = size * (kind === 2 ? 5.5 : 3.8);
      transform.rotation.set(0, random() * Math.PI * 2, (random() - .5) * .07);
      if (templates) transform.scale.setScalar(size);
      else transform.scale.set(spread, size * (kind === 2 ? 6 : 9), spread);
      transform.position.set(x, y - .16, z);
      transform.updateMatrix();
      tree.scale = transform.scale.clone();
      tree.original = transform.matrix.clone();
      tree.shade = new THREE.Color(.72 + random() * .48, .74 + random() * .26, .68 + random() * .3);
      mesh?.setMatrixAt(index, transform.matrix);
      mesh?.setColorAt(index, tree.shade);
    });
    if (!mesh) continue;
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    vegetation.push({ mesh, distance: 210, tree: true });
    scene.add(mesh);
  }

  const color = new THREE.Color();
  const scenery = [
    { name: 'Rocks', asset: assets.rock_largeC, count: 280 },
    { name: 'Scrub', asset: templates ? groundCover(templates, false) : assets.plant_bushDetailed, count: 780 },
    { name: 'Grass', asset: templates ? groundCover(templates, true) : assets.grass_leafsLarge, count: templates ? 3800 : 1800, grass: true },
  ];
  for (const { name, asset, count, grass } of scenery) {
    const { geometry, material } = asset;
    const cells = new Map();
    for (let i = 0; i < count; i++) {
      let x, z;
      do {
        z = (random() - .5) * 2 * worldLimit;
        if (i < count * .45) {
          x = woods.x + (random() - .5) * 265;
          z = woods.z + (random() - .5) * 186;
        } else if (grass && i < count * .75) {
          const lane = i % 3;
          x = (lane ? districtCenter(lane === 1 ? -1 : 1, z) : roadCenter(z)) +
            (i % 2 ? 1 : -1) * (5 + random() * 4);
        } else {
          x = (random() - .5) * 2 * worldLimit;
        }
      } while (atCliff(x, z) || creekDepth(x, z) > .07 || nearSites(x, z) || nearOutpost(x, z) || nearShelter(x, z) || inClearing(x, z) || insideFarm(x, z) || insideLot(x, z) || (!grass && nearHomes(x, z)) || !roadClearance(x, z, .85));
      const size = .28 + random() * .85;
      transform.position.set(x, elevation(x, z) - .04, z);
      transform.rotation.set(0, random() * Math.PI, 0);
      if (templates && name !== 'Rocks') transform.scale.set(size * .85, size, size * .85);
      else transform.scale.set(size * 1.6, size * .56, size);
      transform.updateMatrix();
      const key = Math.floor(x / 72) + ':' + Math.floor(z / 72);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push({ matrix: transform.matrix.clone(), shade: .7 + random() * .3 });
    }
    // Batch shoreline clusters into the same visibility cells as the forest.
    if (grass || name === 'Rocks') {
      for (let i = 0; i < 106; i++) {
        const center = 144 + random() * 211;
        const side = random() < .5 ? -1 : 1;
        for (let j = 0; j < (grass ? 8 : 4); j++) {
          const z = center + random() * 3;
          const x = creekX(z) + side * (creekWidth(z) + random() * 1.65 - (grass ? .12 : 1.05));
          const size = .2 + random() * (grass ? .67 : .36);
          transform.position.set(x, elevation(x, z) - .06, z);
          transform.rotation.y = random() * Math.PI;
          transform.scale.set(size, size * (grass ? 1.7 : .56), size * .74);
          transform.updateMatrix();
          const key = '0:' + Math.floor(z / 72);
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push({ matrix: transform.matrix.clone(), shade: (grass ? .68 : .18) + random() * .23 });
        }
      }
    }
    // Group boulders along both edges of the drop and around the plunge pool.
    if (name === 'Rocks') for (const edge of falls) {
      for (const side of [-1, 1]) for (let i = 0; i < 90; i++) {
        const x = edge + (i < 52 ? random() * 2.5 : -random() * 5);
        const z = riverZ(x) + side * (6 + random() * 12);
        const size = .45 + random() * (i < 52 ? 1.5 : .64);
        transform.position.set(x + (i < 52 ? .55 : 0), elevation(x, z) - size * .53, z);
        transform.rotation.set(random() * .65, random() * Math.PI, random() * .6);
        transform.scale.set(size, size * .9, size * 1.18);
        transform.updateMatrix();
        const key = Math.floor(x / 72) + ':' + Math.floor(z / 72);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push({ matrix: transform.matrix.clone(), shade: .09 + random() * .12 });
      }
    }
    for (const [key, instances] of cells) {
      const mesh = new THREE.InstancedMesh(geometry, material, instances.length);
      mesh.name = name + ' ' + key;
      instances.forEach(({ matrix, shade }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color.setScalar(shade));
      });
      if (templates) mesh.userData.cover = instances;
      mesh.computeBoundingSphere();
      vegetation.push({ mesh, distance: grass ? 105 : 165 });
      scene.add(mesh);
    }
  }

  const stump = assets.stump_roundDetailed;
  const stumps = new THREE.InstancedMesh(stump.geometry, stump.material, treeCount);
  stumps.count = 0;
  stumps.frustumCulled = false;
  scene.add(stumps);
  const section = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  function treesNear(x, z, radius) {
    const found = [];
    for (let column = Math.floor((x - radius) / cellSize); column <= Math.floor((x + radius) / cellSize); column++) {
      for (let row = Math.floor((z - radius) / cellSize); row <= Math.floor((z + radius) / cellSize); row++) {
        for (const tree of treeCells.get(column + ',' + row) || []) {
          if (Math.hypot(tree.x - x, tree.z - z) <= radius) found.push(tree);
        }
      }
    }
    return found;
  }
  const trees = [...regions.values()].flat();
  const refresh = templates && nearbyGrove(scene, templates, trees, treesNear);
  let dirty = true;
  const falling = [];
  const cleared = new Map();
  function clearPlot(x, z, half) {
    for (const { mesh } of vegetation) {
      if (!mesh.userData.cover) continue;
      mesh.userData.cover.forEach(({ matrix }, i) => {
        if (Math.abs(matrix.elements[12] - x) < half && Math.abs(matrix.elements[14] - z) < half) {
          if (!cleared.has(mesh)) cleared.set(mesh, new Set());
          cleared.get(mesh).add(i);
          mesh.setMatrixAt(i, hidden);
          mesh.instanceMatrix.needsUpdate = true;
        }
      });
    }
    for (const tree of cutTrees) {
      if (Math.abs(tree.x - x) <= half && Math.abs(tree.z - z) <= half) {
        stumps.setMatrixAt(tree.stump, hidden);
        stumps.instanceMatrix.needsUpdate = true;
      }
    }
  }
  function cutTree(tree, player) {
    if (tree.hits >= 3 || ++tree.hits < 3) return false;
    dirty = true;
    if (tree.mesh) {
      tree.mesh.setMatrixAt(tree.index, hidden);
      tree.mesh.instanceMatrix.needsUpdate = true;
    }
    if (templates && player) {
      const pivot = new THREE.Group();
      pivot.position.set(tree.x, tree.y, tree.z);
      const trunk = templates[tree.species].root.clone();
      const pose = new THREE.Group();
      tree.original.decompose(pose.position, pose.quaternion, pose.scale);
      pose.position.set(0, -.16, 0);
      pose.add(trunk);
      pivot.add(pose);
      scene.add(pivot);
      const axis = new THREE.Vector3(tree.z - player.z, 0, player.x - tree.x).normalize();
      falling.push({ pivot, axis, time: 0 });
    }
    tree.stump = stumps.count;
    section.makeScale(tree.radius * 2.2, tree.size * .4, tree.radius * 2.2).setPosition(tree.x, tree.y - .04, tree.z);
    stumps.setMatrixAt(stumps.count++, section);
    stumps.instanceMatrix.needsUpdate = true;
    cutTrees.add(tree);
    return true;
  }
  function advanceFelling(dt) {
    for (let i = falling.length - 1; i >= 0; i--) {
      const fall = falling[i];
      const t = fall.time += dt;
      fall.pivot.setRotationFromAxisAngle(fall.axis, Math.min(t / 1.3, 1) ** 2 * 1.53);
      if (t > 1.3) fall.pivot.position.y -= dt * 3;
      if (t >= 1.9) {
        scene.remove(fall.pivot);
        falling.splice(i, 1);
      }
    }
  }
  function resetTrees() {
    for (const { pivot } of falling) scene.remove(pivot);
    falling.length = 0;
    for (const [mesh, indices] of cleared) {
      for (const i of indices) mesh.setMatrixAt(i, mesh.userData.cover[i].matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
    cleared.clear();
    for (const cell of treeCells.values()) for (const tree of cell) tree.hits = 0;
    for (const tree of cutTrees) {
      if (tree.mesh) {
        tree.mesh.setMatrixAt(tree.index, tree.original);
        tree.mesh.instanceMatrix.needsUpdate = true;
      }
      dirty = true;
    }
    stumps.count = 0;
    cutTrees.clear();
  }
  const terrainCenter = new THREE.Vector3(Infinity, 0, 0);
  function updateDetail(position, camera, frustum) {
    if (templates && terrainCenter.distanceToSquared(position) > 24 ** 2) {
      streamTerrain(position);
      terrainCenter.copy(position);
    }
    refresh?.(position, dirty, camera, frustum);
    dirty = false;
    for (const { mesh, distance, tree } of vegetation) {
      const radius = distance + mesh.boundingSphere.radius;
      const distanceSq = mesh.boundingSphere.center.distanceToSquared(position);
      mesh.visible = distanceSq < radius * radius;
      if (tree) mesh.castShadow = distanceSq < (55 + mesh.boundingSphere.radius) ** 2;
    }
  }
  const nearRoad = (x, z, margin) => roadCells.get(cellKey(x, z))?.some(
    ({ px, pz, half }) => Math.hypot(px - x, pz - z) < half + margin);
  return { updateCreek, trees, treesNear, nearRoad, cutTree, advanceFelling, clearPlot, resetTrees, updateDetail };
}

function addFieldRows(scene) {
  const furrow = surface('#78604b', 'soil', 5);
  const crop = new THREE.MeshStandardMaterial({ color: 0x8b8550, roughness: 1, side: THREE.DoubleSide });
  const fields = [
    { x: 2, z: -75, width: 22, depth: 24 },
    { x: 28, z: -83, width: 20, depth: 21 },
  ];
  for (const { x, z, width, depth } of fields) {
    const geometry = new THREE.PlaneGeometry(width, depth, 16, 16).rotateX(-Math.PI / 2);
    geometry.translate(x + width / 2, 0, z + depth / 2);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const ripple = i % 17 % 2 ? .12 : .04;
      positions.setY(i, elevation(positions.getX(i), positions.getZ(i)) + ripple);
    }
    geometry.computeVertexNormals();
    const dirt = new THREE.Mesh(geometry, furrow);
    dirt.receiveShadow = true;
    scene.add(dirt);
    const blades = [];
    for (let row = 1; row < 14; row++) {
      const px = x + width * row / 15;
      for (let column = 1; column < 38; column++) {
        const pz = z + depth * column / 39;
        const py = elevation(px, pz) + .12;
        const height = .24 + .14 * Math.sin(row * 9 + column * 4) ** 2;
        blades.push(px - .12, py, pz, px + .11, py, pz + .05, px + .035, py + height, pz + .07);
        blades.push(px, py, pz - .11, px + .095, py, pz + .1, px + .025, py + height * .85, pz + .02);
      }
    }
    const cropMesh = new THREE.BufferGeometry();
    cropMesh.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
    cropMesh.computeVertexNormals();
    scene.add(new THREE.Mesh(cropMesh, crop));
  }
}
