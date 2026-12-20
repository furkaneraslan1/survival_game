import { createWaterfall } from './waterfall-study.js';
import { treeBark } from './terrain-designs.js';
import { waterStyles } from './terrain-regions.mjs';
import * as T from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { crown, ripples, seed, surfaceDesign } from './terrain-designs.js';

const river = z => -6 + Math.sin(z * .17) * 1.55;
const lane = z => 4 + Math.sin(z * .14 + 1) * 1.7;
const bank = (x, z) => Math.abs(x - river(z)) - 3.35;
const ground = (x, z) => {
  const edge = bank(x, z), shoulder = Math.abs(x - lane(z));
  const hills = .35 * Math.sin(z * .64 + x * .51) + .55 * Math.sin(x * .27 - z * .5);
  return -.43 + .89 * T.MathUtils.smoothstep(edge, -1.2, 1.8)
    + T.MathUtils.smoothstep(shoulder, 2.5, 9) * T.MathUtils.smoothstep(edge, 1, 6) *
      (hills + Math.abs(x) * .08) + .042 * Math.sin(z * 1.7 + x * 2.5) * T.MathUtils.smoothstep(shoulder, 2.3, 3.4);
};
function terrain(road) {
  const geo = new T.PlaneGeometry(1, 1, road ? 14 : 160, 180);
  const { position, uv } = geo.attributes, colors = [];
  for (let j = 0; j < position.count; j++) {
    const z = -uv.getY(j) * 72 + 24;
    const across = uv.getX(j) - .5;
    const x = road ? lane(z) + across * (5.1 + .09 * Math.sin(8 * z)) : across * 68;
    position.setXYZ(j, x, ground(x, z) + (road ? .036 + .04 * Math.cos(across * Math.PI) : 0), z);
    const shade = road ? 1 - .4 * Math.abs(across) ** 2 :
      (.82 + .16 * Math.sin(x * .9 + z) + .13 * Math.sin(x * 2 - z * .53)) *
      (.38 + .62 * T.MathUtils.smoothstep(bank(x, z), -.3, 1.5));
    colors.push(shade, shade, shade);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
function scatter(scene, geometry, material, specs) {
  const mesh = new T.InstancedMesh(geometry, material, specs.length);
  const obj = new T.Object3D();
  specs.forEach(([x, y, z, w, h, d, angle, light], j) => {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.y = angle;
    obj.updateMatrix();
    mesh.setMatrixAt(j, obj.matrix);
    mesh.setColorAt(j, new T.Color().setScalar(light));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
function woodland(i) {
  const trees = new T.Group(), random = seed(74 + i * 776);
  const trunks = [], planes = [[], []];
  for (let k = 0; k < 355; k++) {
    const x = random() * 60 - 30, z = random() * 62 - 43;
    if (bank(x, z) < 1.55 || Math.abs(x - lane(z)) < 3.35 ||
        (Math.abs(x) < 2.5 && z > -7 && z < 15)) continue;
    const y = ground(x, z) - .13, h = (8 + random() * 8) * [1.1, .9, .78][i];
    const w = h * [.43, .51, .93][i], a = random() * Math.PI, light = .6 + random() * .68;
    const radius = h * [.014, .009, .023][i];
    trunks.push([x, y, z, radius, h * .83, radius, a, light]);
    for (let j = 0; j < 3; j++) planes[k % 2].push([x, y, z, w, h, 1, a + j * Math.PI / 3, light]);
  }
  const map = treeBark(i);
  const bark = new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: .035 });
  scatter(trees, new T.CylinderGeometry(.2, 1, 1, 8).translate(0, .5, 0), bark, trunks);
  planes.forEach((set, j) => {
    const mat = new T.MeshLambertMaterial({ map: crown(i, j), side: T.DoubleSide, alphaTest: .38 });
    scatter(trees, new T.PlaneGeometry(1, 1).translate(0, .5, 0), mat, set);
  });
  return trees;
}

export function createLandscapeStudy() {
  const scene = new T.Scene();
  scene.background = new T.Color(0xe2e3d7);
  scene.fog = new T.FogExp2(0xe2e3d7, .033);
  scene.add(new T.HemisphereLight(0xddeeff, 0xbda587, 1.26));
  const sun = new T.DirectionalLight(0xffe3b1, 2.65);
  sun.position.set(-14, 17, -13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 18, bottom: -18, near: .2, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .035;
  scene.add(sun);
  const soil = new T.Mesh(terrain(false), null), road = new T.Mesh(terrain(true), null);
  soil.receiveShadow = road.receiveShadow = true;
  scene.add(soil, road);
  const water = new Water(new T.PlaneGeometry(26, 72), {
    textureWidth: 512, textureHeight: 512, fog: true,
    sunDirection: sun.position.clone().normalize(), sunColor: 0xffecd4,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.set(-6, 0, -12);
  scene.add(water);
  const random = seed(6272), rocks = [], grasses = [];
  for (let j = 0; j < 7800; j++) {
    const z = random() * 41 - 28;
    const x = j < 440 ? river(z) + (j % 2 ? -1 : 1) * (2.5 + random() * 2) : random() * 36 - 18;
    if (Math.abs(x - lane(z)) < 2.56 || bank(x, z) < -1.1) continue;
    const y = ground(x, z);
    if (j < 440 || j % 19 === 0) {
      const w = .04 + random() ** 4 * .65;
      rocks.push([x, y, z, w, w * .62, w * .81, random() * 5, random() + .33]);
    } else if (y > .06 && Math.sin(z * 2 + x) + Math.cos(x * 3) > -.32) {
      const h = .09 + random() ** 2 * .36;
      grasses.push([x, y - .04, z, h, h, h, random() * 6, .33 + random()]);
    }
  }
  const stone = new T.IcosahedronGeometry(1, 1);
  const points = stone.attributes.position;
  for (let j = 0; j < points.count; j++) {
    const x = points.getX(j), y = points.getY(j), z = points.getZ(j);
    const scale = .95 + .12 * Math.sin(12 * x + z * 9 + y * 6);
    points.setXYZ(j, x * scale, y * scale, z * scale);
  }
  const granite = surfaceDesign(2, true);
  granite.vertexColors = false;
  granite.map.repeat.set(2, 1);
  granite.color.setHex(0xb8b7ba);
  scatter(scene, stone, granite, rocks);
  const blades = new T.BufferGeometry(), verts = [];
  for (let k = 0; k < 24; k++) {
    const x = random() - .5, z = random() - .5;
    verts.push(x, 0, z, x + .075, 0, z, x * 1.7, .35 + random() * .8, z * 1.7);
  }
  blades.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  blades.computeVertexNormals();
  scatter(scene, blades, new T.MeshLambertMaterial({color: 0x8b933b, side: T.DoubleSide}), grasses);
  const cache = [[], [], [], []];
  const falls = [];
  let current, waterfall;
  function apply([w, f, s, r, wf], showFalls = false) {
    if (waterfall) waterfall.visible = false;
    road.visible = !showFalls;
    if (showFalls) {
      if (!falls[wf]) {
        const group = createWaterfall(wf, water.material.uniforms.time);
        group.position.set(river(-.5), 0, -2);
        scene.add(group);
        falls[wf] = group;
      }
      waterfall = falls[wf];
      waterfall.visible = true;
    }
    const uniforms = water.material.uniforms;
    uniforms.normalSampler.value = cache[0][w] ??= ripples(w);
    uniforms.waterColor.value.setHex(waterStyles[w].color);
    uniforms.distortionScale.value = waterStyles[w].distortion;
    uniforms.size.value = waterStyles[w].size;
    if (current) current.visible = false;
    if (!cache[1][f]) scene.add(cache[1][f] = woodland(f));
    current = cache[1][f];
    current.visible = true;
    soil.material = cache[2][s] ??= surfaceDesign(s);
    road.material = cache[3][r] ??= surfaceDesign(r, true);
  }
  return { scene, apply, clock: water.material.uniforms.time };
}
