import * as THREE from 'three';

export const worldLimit = 290;
const roadWidth = 6.1;
export function roadCenter(z) {
  return 19 * Math.sin(z / 56) + 10 * Math.sin(z / 101);
}

export function districtCenter(side, z) {
  return side * (126 + 14 * Math.cos(z / 83) + 7 * Math.sin(z / 39));
}

function sampleRoute(from, to, path) {
  const steps = Math.ceil(Math.abs(to - from) / 2);
  return Array.from({ length: steps + 1 }, (_, i) => path(THREE.MathUtils.lerp(from, to, i / steps)));
}

export const roads = [{ width: roadWidth, points: sampleRoute(-318, 318, z => [roadCenter(z), z]) }];
for (const side of [-1, 1]) {
  roads.push({ width: 5.2, points: sampleRoute(-246, 246, z => [districtCenter(side, z), z]) });
  for (const z of [-190, -13, 171]) {
    const start = roadCenter(z), end = districtCenter(side, z);
    roads.push({ width: 5, points: sampleRoute(start, end, x => [
      x, z + 12 * Math.sin(Math.PI * (x - start) / (end - start)),
    ]) });
  }
}

export function elevation(x, z) {
  const main = THREE.MathUtils.smoothstep(Math.abs(x - roadCenter(z)), 28, 85);
  const district = THREE.MathUtils.smoothstep(Math.abs(x - districtCenter(Math.sign(x), z)), 27, 65);
  return main * district * (9 + 6 * Math.sin(x / 46 + z / 81) +
    4 * Math.cos(z / 46) + 1.4 * Math.sin(x / 19 - z / 23));
}

export function surface(color, detail = 'grain', repeat = 1) {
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
      const radius = 2 + Math.random() * 11, x = Math.random() * 128, y = Math.random() * 128;
      const patch = ctx.createRadialGradient(x, y, 0, x, y, radius);
      patch.addColorStop(0, i % 2 ? '#b8a57535' : '#332f1f48');
      patch.addColorStop(1, '#00000000');
      ctx.fillStyle = patch;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  }
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = i % 2 ? '#151b162d' : '#eddfc321';
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  return new THREE.MeshStandardMaterial({ map, roughness: .95 });
}

export function addLandscape(scene) {
  const land = new THREE.PlaneGeometry(760, 760, 220, 220).rotateX(-Math.PI / 2);
  const positions = land.attributes.position;
  const colors = [];
  const shade = new THREE.Color();
  const meadow = new THREE.Color('#bec597');
  const scrub = new THREE.Color('#8d9a76');
  const dryGrass = new THREE.Color('#c6b58c');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    positions.setY(i, elevation(x, z));
    const patch = .5 + .23 * Math.sin(x * .053 + z * .071) + .21 * Math.cos(z * .115 - x * .085);
    const dry = THREE.MathUtils.smoothstep(Math.sin(x * .035 - z * .067), .05, .93);
    shade.copy(meadow).lerp(scrub, patch).lerp(dryGrass, dry * .75);
    colors.push(shade.r, shade.g, shade.b);
  }
  land.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  land.computeVertexNormals();
  const grass = surface('#939871', 'soil', 185);
  grass.map.anisotropy = 4;
  grass.vertexColors = true;
  const ground = new THREE.Mesh(land, grass);
  ground.receiveShadow = true;
  scene.add(ground);

  function addRoadLayer(extraWidth, height, material) {
    const vertices = [], uv = [], faces = [];
    for (const { points, width } of roads) {
      let length = 0;
      for (let i = 0; i < points.length; i++) {
        const [x, z] = points[i];
        const before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
        const dx = after[0] - before[0], dz = after[1] - before[1];
        const size = Math.hypot(dx, dz);
        const half = width / 2 + extraWidth;
        if (i) length += Math.hypot(x - before[0], z - before[1]);
        const index = vertices.length / 3;
        for (const side of [-1, 1]) {
          const edgeX = x + side * dz / size * half;
          const edgeZ = z - side * dx / size * half;
          vertices.push(edgeX, elevation(edgeX, edgeZ) + height, edgeZ);
          uv.push(side === -1 ? 0 : width / 2, length / 2);
        }
        if (i) faces.push(index - 2, index, index - 1, index - 1, index, index + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  addRoadLayer(.64, .075, surface('#756c57'));
  addRoadLayer(0, .16, surface('#686557', 'soil'));
  const transform = new THREE.Object3D();
  const roadClearance = (x, z, margin) => !roads.some(({ points, width }) =>
    points.some(([px, pz]) => Math.abs(px - x) < width / 2 + margin && Math.abs(pz - z) < width / 2 + margin));
  const nearHomes = (x, z) => Math.abs(z) < 265 && (
    Math.abs(x - roadCenter(z)) < 23 || Math.abs(x - districtCenter(Math.sign(x), z)) < 26
  );

  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.12, .31, 5, 8), surface('#5d5343'), 480);
  const canopy = new THREE.IcosahedronGeometry(1, 2);
  const leaves = canopy.attributes.position;
  for (let i = 0; i < leaves.count; i++) {
    const x = leaves.getX(i), y = leaves.getY(i), z = leaves.getZ(i);
    const variation = 1 + .13 * Math.sin(x * 11 + y * 6) * Math.cos(z * 13 - y * 8);
    leaves.setXYZ(i, x * variation, y * variation, z * variation);
  }
  const crowns = new THREE.InstancedMesh(canopy, surface('#6b7750', 'soil'), trunks.count * 3);
  const color = new THREE.Color();
  const groveCenters = [[-235, -180], [-57, -88], [210, -120], [-195, 88], [62, 70], [217, 211]];
  const treeCells = new Map();
  const cellSize = 12;
  const cutTrees = new Set();
  for (let i = 0; i < trunks.count; i++) {
    let x, z;
    do {
      const [gx, gz] = groveCenters[i % groveCenters.length];
      x = gx + (Math.random() - .5) * 155;
      z = gz + (Math.random() - .5) * 167;
    } while (nearHomes(x, z) || !roadClearance(x, z, 4));
    const y = elevation(x, z);
    const size = .7 + Math.random() * 1.05;
    const spread = .82 + Math.random() * .6;
    const cell = Math.floor(x / cellSize) + ',' + Math.floor(z / cellSize);
    if (!treeCells.has(cell)) treeCells.set(cell, []);
    treeCells.get(cell).push({ index: i, x, y, z, size, hits: 0, original: [] });
    transform.rotation.set(0, Math.random() * Math.PI, (Math.random() - .5) * .12);
    transform.scale.setScalar(size);
    transform.position.set(x, y + 2.4 * size, z);
    transform.updateMatrix();
    trunks.setMatrixAt(i, transform.matrix);
    const tone = Math.random();
    for (let part = 0; part < 3; part++) {
      const angle = part * Math.PI * 2 / 3 + i;
      transform.position.set(x + Math.cos(angle) * size * spread, y + (4.55 + part * .54) * size, z + Math.sin(angle) * size * spread);
      transform.scale.set(1.85 * size * spread, (1.33 + part * .32) * size, 1.65 * size * spread);
      transform.updateMatrix();
      const index = i * 3 + part;
      crowns.setMatrixAt(index, transform.matrix);
      crowns.setColorAt(index, color.setHSL(.16 + tone * .09, .17 + tone * .22, .42 + Math.random() * .16));
    }
  }
  scene.add(trunks, crowns);

  const grassBlade = new THREE.BufferGeometry();
  grassBlade.setAttribute('position', new THREE.Float32BufferAttribute([
    -.25, 0, 0, .02, 0, 0, -.10, .55, .12,
    .01, 0, .04, .19, 0, .06, .24, .48, -.03,
    -.08, 0, -.18, .11, 0, .19, .03, .7, .13,
  ], 3));
  grassBlade.computeVertexNormals();
  const vegetation = [];
  const scenery = [
    { name: 'Rocks', geometry: new THREE.IcosahedronGeometry(1, 1), material: surface('#8c8978', 'soil'), count: 270 },
    { name: 'Scrub', geometry: canopy, material: surface('#7b8053', 'soil'), count: 550, lifted: true },
    { name: 'Grass', geometry: grassBlade, material: new THREE.MeshBasicMaterial({ color: 0x9ca574, side: THREE.DoubleSide }), count: 3200, grass: true },
  ];
  for (const { name, geometry, material, count, grass, lifted } of scenery) {
    const cells = new Map();
    for (let i = 0; i < count; i++) {
      let x, z;
      do {
        z = (Math.random() - .5) * 2 * worldLimit;
        if (grass && i < 1600) {
          const lane = i % 3;
          x = (lane ? districtCenter(lane === 1 ? -1 : 1, z) : roadCenter(z)) +
            (i % 2 ? 1 : -1) * (5 + Math.random() * 4);
        } else {
          x = (Math.random() - .5) * 2 * worldLimit;
        }
      } while ((!grass && nearHomes(x, z)) || !roadClearance(x, z, .85));
      const size = .28 + Math.random() * .85;
      transform.position.set(x, elevation(x, z) + (lifted ? size * .23 : 0), z);
      transform.rotation.set(0, Math.random() * Math.PI, 0);
      transform.scale.set(size * 1.6, size * .56, size);
      transform.updateMatrix();
      const key = Math.floor(x / 72) + ':' + Math.floor(z / 72);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push({ matrix: transform.matrix.clone(), shade: .7 + Math.random() * .3 });
    }
    for (const [key, instances] of cells) {
      const mesh = new THREE.InstancedMesh(geometry, material, instances.length);
      mesh.name = name + ' ' + key;
      instances.forEach(({ matrix, shade }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color.setScalar(shade));
      });
      mesh.computeBoundingSphere();
      vegetation.push({ mesh, distance: grass ? 105 : 165 });
      scene.add(mesh);
    }
  }

  const stumpMaterial = new THREE.MeshStandardMaterial({ color: 0xd6ae70, roughness: 1 });
  const stumps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.23, .33, .44, 8), stumpMaterial, trunks.count);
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
  function cutTree(tree) {
    if (tree.hits >= 3 || ++tree.hits < 3) return false;
    tree.original.push(new THREE.Matrix4());
    trunks.getMatrixAt(tree.index, tree.original[0]);
    trunks.setMatrixAt(tree.index, hidden);
    for (let part = 0; part < 3; part++) {
      const index = tree.index * 3 + part;
      tree.original.push(new THREE.Matrix4());
      crowns.getMatrixAt(index, tree.original[part + 1]);
      crowns.setMatrixAt(index, hidden);
    }
    section.makeScale(tree.size, tree.size, tree.size).setPosition(tree.x, tree.y + .19 * tree.size, tree.z);
    stumps.setMatrixAt(stumps.count++, section);
    stumps.instanceMatrix.needsUpdate = true;
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    cutTrees.add(tree);
    return true;
  }
  function resetTrees() {
    for (const cell of treeCells.values()) for (const tree of cell) tree.hits = 0;
    for (const tree of cutTrees) {
      trunks.setMatrixAt(tree.index, tree.original[0]);
      for (let part = 0; part < 3; part++) crowns.setMatrixAt(tree.index * 3 + part, tree.original[part + 1]);
      tree.original.length = 0;
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    stumps.count = 0;
    cutTrees.clear();
  }
  function updateDetail(position) {
    for (const { mesh, distance } of vegetation) {
      const radius = distance + mesh.boundingSphere.radius;
      mesh.visible = mesh.boundingSphere.center.distanceToSquared(position) < radius * radius;
    }
  }
  return { treesNear, cutTree, resetTrees, updateDetail };
}
