import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import groveUrl from './assets/blackwood.glb?url';
import crownsUrl from './assets/blackwood-far.webp?url';
import { biomeAt, heightAt, meshHeight, noise, roadDistance, waterLevel } from './county-land.mjs';
import { landmarks } from './atlas/geography.mjs';

// The same five EZ-Tree models appear on the existing Blackwood map. Each has
// a matching baked column in blackwood-far.webp, in this order.
const heights = [12, 16, 10, 11, 13];
const urban = (b) => b === 'zone' || b === 'city' || b === 'quarantine';
const reserved = (x, z) => landmarks.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 54 ** 2);
// Open verges near the hospital. Leave room for the entrance and parking bays.
function verge(x, z) {
  const u = x - landmarks[0].x,
    v = z - landmarks[0].z;
  return (
    (v > 19 && v < 47 && (u < -2 || u > 29) && u > -43 && u < 49) ||
    (v < 2 && v > -40 && (u < -36 || u > 46) && Math.abs(u) < 52)
  );
}
const building = (x, z) =>
  Math.abs(x - 48 * Math.round(x / 48)) < 14 && Math.abs(z - 48 * Math.round(z / 48)) < 14;
function randomAt(x, z) {
  let n = Math.imul(x, 0x85ebca6b) ^ Math.imul(z, 0x9e3779b1) ^ 0x145cb225;
  return () => {
    n ^= n << 13;
    n ^= n >>> 17;
    n ^= n << 5;
    return (n >>> 0) / 4294967296;
  };
}

// Bake a soft pocket of shade under each crown. The terrain is a row-major
// grid with a skirt past the last row. No extra textures or draw calls.
function shadeGround(colors, stride, x, z, radius) {
  const limit = stride - 1;
  for (let i = Math.max(0, Math.ceil(x - radius)); i <= Math.min(limit, x + radius); i++)
    for (let j = Math.max(0, Math.ceil(z - radius)); j <= Math.min(limit, z + radius); j++) {
      const falloff = 1 - ((x - i) ** 2 + (z - j) ** 2) / (radius * radius);
      if (falloff <= 0) continue;
      const a = (i + j * stride) * 3;
      const shade = 1 - 0.52 * falloff * falloff;
      colors[a] *= shade;
      colors[a + 1] *= shade;
      colors[a + 2] *= shade;
    }
}

function grove({ x, z, size }, step, colors) {
  const trees = [];
  // Sample the neighbouring ring too so both sides of a streaming seam
  // agree on the shade at every shared vertex. Only the owner emits a tree.
  for (let i = x - 4; i < x + size + 4; i += 4)
    for (let j = z - 4; j < z + size + 4; j += 4) {
      const rand = randomAt(i, j);
      const px = i + 0.4 + 3.2 * rand(),
        pz = j + 0.4 + 3.2 * rand();
      const b = biomeAt(px, pz);
      const pocket = noise(px / 51, pz / 47) * 0.34 + noise(px / 21, pz / 15) * 0.15;
      const density = verge(px, pz)
        ? 0.18
        : urban(b)
          ? 0.049
          : b === 'forest'
            ? 0.43 + pocket * 0.6
            : b === 'fields'
              ? 0.01 + Math.max(0, pocket - 0.3)
              : b === 'marsh'
                ? 0.035 + pocket * 0.23
                : b === 'mountain'
                  ? 0.21 + pocket
                  : 0.085 + pocket;
      if (
        rand() > density ||
        (!verge(px, pz) && ((urban(b) && building(px, pz)) || reserved(px, pz))) ||
        roadDistance(px, pz) < 3.6
      )
        continue;
      const y = meshHeight(px, pz, step);
      const chance = rand(),
        scale = 0.56 + rand() * 0.83;
      const yaw = rand() * Math.PI * 2,
        shade = 0.8 + rand() * 0.4;
      if (y < waterLevel + 0.65 || y > 201) continue;
      if (colors)
        shadeGround(colors, size / step + 1, (px - x) / step, (pz - z) / step, Math.min(4, scale * 4) / step);
      if (i < x || i >= x + size || j < z || j >= z + size) continue;
      const pine = b === 'mountain' || y > 82 || chance < (b === 'forest' ? 0.59 : 0.26);
      const species = pine ? ((chance * 17) % 1 < 0.5 ? 0 : 1) : chance > 0.95 ? 3 : chance > 0.79 ? 4 : 2;
      trees.push({ x: px, y: y - 0.2, z: pz, scale, yaw, species, shade, close: false });
    }
  // Bury the trunk of miniature ash crowns for low hedges in the understorey.
  const rand = randomAt(x, z);
  if (step === 2)
    for (let i = 0; i < 130; i++) {
      const px = x + rand() * size,
        pz = z + rand() * size;
      const b = biomeAt(px, pz);
      if ((!verge(px, pz) && (urban(b) || reserved(px, pz))) || roadDistance(px, pz) < 2.3) continue;
      if (b !== 'forest' && noise(px / 14, pz / 14) < 0) continue;
      const y = meshHeight(px, pz);
      if (y < waterLevel + 0.2 || y > 168) continue;
      const scale = 0.13 + rand() * 0.16;
      trees.push({
        x: px,
        y: y - 3.85 * scale,
        z: pz,
        scale,
        yaw: 6.28 * rand(),
        species: 4,
        shade: 0.84 + rand() * 0.41,
        close: false,
        hedge: true,
      });
    }
  return trees;
}

function silhouetteMaterial() {
  const map = new T.TextureLoader().load(crownsUrl);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.19 });
  // Rotate each cutout in the vertex shader. Both horizontal and pitched
  // survey cameras can see the foliage without per-frame CPU matrix updates.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec2 corner;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 right = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
       vec3 sky = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
       vec3 axis = mix(vec3(0.,1.,0.),sky,smoothstep(.04,.48,1.-sky.y));
       vec3 transformed = position + right*corner.x + axis*corner.y;
       transformed.y -= (1. - axis.y) * abs(corner.x) * .96;`
      );
  };
  return material;
}

function silhouettes(trees, material) {
  const pos = [],
    normal = [],
    uv = [],
    color = [],
    corner = [],
    indices = [];
  trees.forEach(({ x, y, z, scale, species, shade }, i) => {
    const width = heights[species] * 1.16 * scale;
    for (let j = 0; j < 4; j++) {
      const u = j & 1,
        v = j >> 1;
      pos.push(x, y + width * 0.48, z);
      normal.push(0, 1, 0);
      corner.push((u - 0.5) * width, (v - 0.48) * width);
      uv.push((species + 0.01 + 0.98 * u) / 5, v);
      const c = shade * (v ? 1.21 : 0.54);
      color.push(c, c, c * 0.95);
    }
    const a = 4 * i;
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  });
  const g = new T.BufferGeometry();
  for (const [name, data, size] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['normal', normal, 3],
    ['color', color, 3],
    ['corner', corner, 2],
  ]) {
    g.setAttribute(name, new T.Float32BufferAttribute(data, size));
  }
  g.setIndex(indices);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 18;
  return new T.Mesh(g, material);
}

// Paint a small bank of leaning blades, broken seed heads, flowers and reeds.
// These are cutouts, so the forest floor never needs transparent mesh sorting.
function tuft(kind) {
  const surface = document.createElement('canvas');
  surface.width = 256;
  surface.height = 192;
  const c = surface.getContext('2d');
  const rand = randomAt(kind, 13);
  const reed = kind === 2,
    bloom = kind === 1;
  for (let i = 0; i < 165; i++) {
    const x = 41 + rand() * 174;
    const h = (0.38 + rand() * 0.58) * (1 - 0.003 * Math.abs(x - 128)) * 178;
    const tip = x + (x - 128) * 0.32 + (rand() - 0.5) * (reed ? 14 : 33);
    const top = 190 - h;
    const base = 2 + rand() * 4;
    const leaf = c.createLinearGradient(0, 190, 0, top);
    leaf.addColorStop(0, '#2d311a');
    leaf.addColorStop(0.45, rand() < 0.5 ? '#747836' : '#707e40');
    leaf.addColorStop(1, reed || rand() < 0.32 ? '#e1b658' : '#adb659');
    c.fillStyle = leaf;
    c.beginPath();
    c.moveTo(x - base, 192);
    c.quadraticCurveTo(x - 3, 190 - h * 0.76, tip, top);
    c.quadraticCurveTo(x + 2, 190 - h * 0.77, x + base, 192);
    c.fill();
    if (i % 10 === 0 && h > 78) {
      c.fillStyle = bloom ? (i % 20 ? '#fffcec' : '#f7be43') : reed ? '#74452a' : '#d0b673';
      c.beginPath();
      c.ellipse(tip, top, bloom ? 4 : 2, bloom ? 3 : 7, (tip - x) / h, 0, 2 * Math.PI);
      c.fill();
    }
  }
  const map = new T.CanvasTexture(surface);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.34,
    alphaToCoverage: true,
  });
  // Give both sides the same upward normal for soft, even backlighting.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;'
    );
  };
  return material;
}

function blades() {
  const g = new T.BufferGeometry();
  const pos = [],
    normal = [],
    uv = [],
    indices = [];
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 4; i++) {
      const u = i & 1,
        v = i >> 1;
      pos.push(j ? 0.13 * v : u - 0.5, v, j ? u - 0.5 : -0.12 * v);
      normal.push(0, 1, 0);
      uv.push(u, v);
    }
    const n = j * 4;
    indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  g.setIndex(indices);
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return g;
}

function meadow(i, j) {
  const rand = randomAt(i, j),
    patches = [];
  for (let n = 0; n < 118; n++) {
    const x = (i + rand()) * 8,
      z = (j + rand()) * 8;
    const b = biomeAt(x, z),
      edge = roadDistance(x, z);
    const lawn =
      verge(x, z) ||
      (z > landmarks[0].z + 19 && z < landmarks[0].z + 55 && Math.abs(x - landmarks[0].x) < 44);
    if (
      edge < 0.48 ||
      (urban(b) && edge < 2.1) ||
      (!lawn && (reserved(x, z) || (urban(b) && building(x, z))))
    )
      continue;
    const patch = noise(x / 9, z / 9);
    if (rand() > (urban(b) ? 0.21 : 0.52) + patch * 0.53 + (edge < 4 ? 0.27 : 0)) continue;
    const y = meshHeight(x, z);
    if (y < waterLevel - 0.1 || y > 190) continue;
    const reeds = b === 'marsh' || y < waterLevel + 0.65 || b === 'fields';
    const kind = reeds ? 2 : noise(x / 6 + 3, z / 8) > 0.4 ? 1 : 0;
    const w = 0.73 + rand() * 0.65;
    const h = (0.34 + rand() * 0.41) * (reeds ? 1.7 : 1) * (patch * 0.4 + 1);
    patches.push({ kind, x, y: y - 0.09, z, w, h, yaw: rand() * Math.PI, shade: 0.71 + rand() * 0.55 });
  }
  return patches;
}

function disposeTree(scene) {
  const textures = new Set(),
    materials = new Set(),
    geometries = new Set();
  scene.traverse((m) => {
    if (!m.isMesh) return;
    materials.add(m.material);
    geometries.add(m.geometry);
    for (const value of Object.values(m.material)) if (value?.isTexture) textures.add(value);
  });
  for (const resource of [...textures, ...materials, ...geometries]) resource.dispose();
}

export function createNature(scene) {
  const hits = new Map();
  const keyOf = ({ x, z }) => x + ',' + z;
  const crowns = silhouetteMaterial();
  const stone = new T.MeshStandardMaterial({ roughness: 0.97, flatShading: true });
  const rock = new T.DodecahedronGeometry(1);
  rock.userData.shared = true;
  const tufts = blades();
  const chunks = new Set(),
    cells = new Map(),
    batches = [];
  let trees,
    parts,
    dirty = true,
    disposed = false;
  const last = new T.Vector3(Infinity, 0, 0);
  const matrix = new T.Matrix4(),
    scale = new T.Vector3(),
    color = new T.Color();
  const instance = new T.Matrix4();

  function batch(geometry, material, count, shadow = false) {
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.receiveShadow = true;
    mesh.castShadow = shadow;
    batches.push(mesh);
    scene.add(mesh);
    return mesh;
  }
  const grasses = [0, 1, 2].map((kind) => batch(tufts, tuft(kind), kind === 1 ? 2600 : 6900));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.load(
    groveUrl,
    ({ scene: models }) => {
      if (disposed) {
        disposeTree(models);
        return;
      }
      trees = models;
      trees.updateMatrixWorld(true);
      parts = heights.map((_, i) => {
        const list = [];
        trees.getObjectByName('Tree' + i).traverse((child) => {
          if (!child.isMesh) return;
          if (child.material.alphaTest) child.material.shadowSide = T.DoubleSide;
          list.push({ mesh: batch(child.geometry, child.material, 200, true), local: child.matrixWorld });
        });
        return list;
      });
      dirty = true;
    },
    undefined,
    (e) => console.warn('Using distant forest silhouettes', e)
  );

  function build(group, bounds, detail) {
    if (detail > 1) return;
    const { x, z, size } = bounds;
    const terrain = group.children.find((child) => child.userData.terrain);
    const placements = grove(bounds, detail ? 4 : 2, terrain?.geometry.attributes.color.array).filter(
      (tree) => hits.get(keyOf(tree)) !== 3
    );
    if (placements.length) {
      const mesh = silhouettes(placements, crowns);
      group.add(mesh);
      if (!detail) {
        if (group.userData.solid)
          for (const tree of placements)
            if (!tree.hedge)
              tree.remove = group.userData.solid(tree.x, tree.z, 0.43 * tree.scale, 0.43 * tree.scale, 6);
        const chunk = { mesh, placements };
        chunks.add(chunk);
        group.addEventListener('removed', () => {
          chunks.delete(chunk);
          dirty = true;
        });
        dirty = true;
      }
    }
    if (detail) return;
    const rand = randomAt(x + 7, z - 31);
    const stones = new T.InstancedMesh(rock, stone, 42 * 4);
    stones.count = 0;
    for (let i = 0; i < 42; i++) {
      const ax = x + size * rand(),
        az = z + size * rand();
      const b = biomeAt(ax, az);
      if (urban(b) || reserved(ax, az)) continue;
      const crag = b === 'mountain' || heightAt(ax, az) > 83;
      if (!crag && rand() > 0.5) continue;
      const r = crag ? 0.85 + rand() * 2.6 : 0.28 + rand() * 0.77;
      for (let j = 0; j < 4; j++) {
        const px = ax + (rand() - 0.5) * r * 3,
          pz = az + (rand() - 0.5) * r * 3;
        const radius = r / (1 + 0.53 * j);
        if (roadDistance(px, pz) < radius + 0.4) continue;
        const y = meshHeight(px, pz);
        if (y < waterLevel - 0.4) continue;
        if (radius > 0.48) group.userData.solid?.(px, pz, radius * 1.35, radius * 1.35, radius * 0.9);
        matrix
          .makeRotationY(rand() * 6)
          .scale(scale.set(radius, radius * (0.5 + rand() * 0.54), radius * 0.76));
        stones.setMatrixAt(stones.count, matrix.setPosition(px, y - 0.15 * radius, pz));
        stones.setColorAt(stones.count++, color.set(0x908a7c).multiplyScalar(0.59 + rand() * 0.6));
      }
    }
    if (stones.count) {
      stones.receiveShadow = stones.castShadow = true;
      group.add(stones);
    }
  }

  function update(p) {
    if (!dirty && last.distanceToSquared(p) < 4) return;
    dirty = false;
    last.copy(p);
    for (const mesh of batches) mesh.count = 0;
    if (parts)
      for (const { mesh, placements } of chunks) {
        const index = mesh.geometry.index;
        for (let i = 0; i < placements.length; i++) {
          const tree = placements[i];
          if (tree.felled) continue;
          const { x, y, z, scale: s, yaw, species, shade } = tree;
          const close =
            (x - p.x) ** 2 + (y + 6 * s - p.y) ** 2 + (z - p.z) ** 2 < (tree.hedge ? 10 : 28) ** 2;
          if (close !== tree.close) {
            tree.close = close;
            const a = i * 4;
            index.array.set(close ? [a, a, a, a, a, a] : [a, a + 1, a + 2, a + 2, a + 1, a + 3], 6 * i);
            index.needsUpdate = true;
          }
          if (!close) continue;
          matrix.makeRotationY(yaw).scale(scale.setScalar(s)).setPosition(x, y, z);
          for (const { mesh: part, local } of parts[species]) {
            part.setMatrixAt(part.count, instance.multiplyMatrices(matrix, local));
            part.setColorAt(part.count++, color.setScalar(shade));
          }
        }
      }

    // Cache small cells across frame updates. Detail only lives around the lens,
    // keeping the cost independent of the total county area.
    const active = new Set();
    if (p.y - heightAt(p.x, p.z) < 48) {
      const px = Math.floor(p.x / 8),
        pz = Math.floor(p.z / 8);
      for (let i = px - 5; i <= px + 5; i++)
        for (let j = pz - 5; j <= pz + 5; j++) {
          if ((i - px) ** 2 + (j - pz) ** 2 > 25) continue;
          const key = i * 2048 + j;
          active.add(key);
          if (!cells.has(key)) cells.set(key, meadow(i, j));
          for (const { kind, x, y, z, w, h, yaw, shade } of cells.get(key)) {
            const mesh = grasses[kind];
            if (mesh.count >= mesh.instanceMatrix.count) continue;
            matrix
              .makeRotationY(yaw)
              .scale(scale.set(w, h, w))
              .setPosition(x, y, z);
            mesh.setMatrixAt(mesh.count, matrix);
            mesh.setColorAt(mesh.count++, color.setScalar(shade));
          }
        }
    }
    for (const key of cells.keys()) if (!active.has(key)) cells.delete(key);
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.computeBoundingSphere();
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, mesh.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }
  function dispose() {
    disposed = true;
    for (const mesh of batches) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    if (trees) disposeTree(trees);
    for (const material of [crowns, stone, ...grasses.map((m) => m.material)]) {
      material.map?.dispose();
      material.dispose();
    }
    rock.dispose();
    tufts.dispose();
    chunks.clear();
    cells.clear();
  }
  function treeAt(x, z, r) {
    for (const { placements } of chunks) {
      for (const tree of placements) {
        if (tree.hedge || tree.felled) continue;
        const pad = r + 0.215 * tree.scale;
        if (Math.abs(x - tree.x) < pad && Math.abs(z - tree.z) < pad) return tree;
      }
    }
  }
  function chop(tree, force) {
    const key = keyOf(tree);
    const count = Math.min(3, (hits.get(key) || 0) + force);
    hits.set(key, count);
    if (count < 3) return false;
    tree.felled = true;
    tree.remove?.();
    for (const { mesh, placements } of chunks) {
      const i = placements.indexOf(tree);
      if (i < 0) continue;
      const index = mesh.geometry.index;
      index.array.fill(0, i * 6, i * 6 + 6);
      index.needsUpdate = true;
    }
    dirty = true;
    return true;
  }
  return { build, update, dispose, treeAt, chop, hits };
}
