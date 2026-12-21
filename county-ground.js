import * as T from 'three';
import { clamp, noise, heightAt, biomeAt, roadDistance, waterLevel } from './county-land.mjs';
import grassUrl from './assets/meadow.webp?url';
import normalUrl from './assets/soil-normal.webp?url';
import waveUrl from './assets/regions/WA01.png?url';

function surface(url) {
  const map = new T.TextureLoader().load(url);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
const colors = {
  forest: 0x495f35,
  marsh: 0x687a42,
  fields: 0xc2a75f,
  plain: 0x86994e,
  mountain: 0x777e47,
  city: 0x90905e,
  zone: 0x858655,
  quarantine: 0x86775b,
};
const grass = Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, new T.Color(v)]));
const beach = new T.Color(0xcab58c),
  gravel = new T.Color(0x877761),
  stone = new T.Color(0x868379);
const snow = new T.Color(0xeae3d2),
  damp = new T.Color(0x455042);
const shade = new T.Color();

export function createGround(scene) {
  const field = surface(grassUrl),
    soil = surface(normalUrl),
    ripples = surface(waveUrl);
  const earth = new T.MeshStandardMaterial({
    vertexColors: true,
    map: field,
    normalMap: soil,
    normalScale: new T.Vector2(0.36, 0.36),
    roughness: 0.96,
  });
  // Use the luminance of the meadow for fine surface detail. The larger patches
  // of ground colour come from the biome, slope, road shoulder and waterline.
  earth.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
     vec3 grassGrain=texture2D(map,vMapUv).rgb;
     diffuseColor.rgb*=clamp(.24+2.25*dot(grassGrain,vec3(.29,.57,.14)),.36,1.42);
   `
    );
  };
  const time = { value: 0 },
    reflection = { value: new T.Color() };
  const lake = new T.MeshStandardMaterial({
    color: 0x165864,
    roughness: 0.24,
    normalMap: ripples,
    normalScale: new T.Vector2(0.42, 0.42),
  });
  lake.onBeforeCompile = (shader) => {
    shader.uniforms.elapsed = time;
    shader.uniforms.waterSky = reflection;
    shader.fragmentShader =
      'uniform float elapsed; uniform vec3 waterSky;\n' +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
     vec2 uv0=vNormalMapUv;
     vec3 a=texture2D(normalMap,uv0+vec2(.011,.026)*elapsed).xyz;
     vec3 b=texture2D(normalMap,uv0.yx*.37-vec2(.021,.017)*elapsed).xyz;
     vec3 swell=texture2D(normalMap,uv0*.12-vec2(.004,.006)*elapsed).xyz;
     vec2 wave=(a.xy+b.xy-1.)*.46+(swell.xy-.5)*.24;
     float phase=uv0.y*16.+sin(uv0.x*3.+uv0.y*1.35+elapsed)*2.1;
     wave.y+=.018*sin(phase+elapsed*.8+wave.x*85.)+.012*sin(uv0.x*13.-uv0.y*7.+elapsed);
     normal=normalize(normal+mat3(viewMatrix)*vec3(wave.x,0.,wave.y));
    `
        )
        .replace(
          '#include <opaque_fragment>',
          `
     float fade=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
     vec3 refl=reflect(-normalize(vViewPosition),normal);
     float glimmer=abs(dot(refl,viewMatrix[1].xyz));
     vec3 tint=mix(vec3(.075,.19,.24),vec3(.73,.89,1.),exp(-2.2*glimmer));
     outgoingLight=mix(outgoingLight,waterSky*tint,.38+.55*fade);
     #include <opaque_fragment>
    `
        );
  };
  const sheet = new T.PlaneGeometry(2304, 2304);
  sheet.rotateX(-Math.PI / 2);
  ripples.repeat.set(175, 175);
  const water = new T.Mesh(sheet, lake);
  water.position.y = waterLevel;
  scene.add(water);
  function update(p, seconds) {
    time.value = seconds;
    reflection.value.copy(scene.fog.color).multiplyScalar(0.8);
    const step = 2304 / 175;
    water.position.x = Math.round(p.x / step) * step;
    water.position.z = Math.round(p.z / step) * step;
  }
  function build(group, { x, z, size }, detail) {
    const step = [2, 4, 16][detail],
      cells = size / step,
      N = cells + 1;
    const count = N * N + N * 4;
    const xyz = new Float32Array(count * 3),
      rgb = new Float32Array(count * 3),
      uv = new Float32Array(count * 2);
    const indices = [],
      distances = new Float32Array(N * N),
      normals = new Float32Array(count * 3);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = j * N + i,
          u = x + i * step,
          v = z + j * step;
        const d = (distances[a] = roadDistance(u, v));
        xyz[a * 3] = u;
        xyz[a * 3 + 1] = heightAt(u, v, d);
        xyz[a * 3 + 2] = v;
        uv[a * 2] = u / 7.7;
        uv[a * 2 + 1] = -v / 7.7;
        if (i < cells && j < cells) indices.push(a, a + N, a + 1, a + N, a + N + 1, a + 1);
      }
    const at = (a) => xyz[a * 3 + 1];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = j * N + i,
          u = x + i * step,
          v = z + j * step,
          h = at(a);
        // Sample across chunk edges. Including the vertical skirts in averaged
        // normals would leave dark lines across the hills every 128 metres.
        const dx =
          ((i < cells ? at(a + 1) : heightAt(u + step, v)) - (i ? at(a - 1) : heightAt(u - step, v))) /
          (2 * step);
        const dz =
          ((j < cells ? at(a + N) : heightAt(u, v + step)) - (j ? at(a - N) : heightAt(u, v - step))) /
          (2 * step);
        const inv = 1 / Math.sqrt(1 + dx * dx + dz * dz);
        normals[3 * a] = -dx * inv;
        normals[3 * a + 1] = inv;
        normals[3 * a + 2] = -dz * inv;
        const patch = noise(u / 31, v / 31) + 0.42 * noise(u / 9, v / 9);
        const kind = biomeAt(u, v);
        shade.copy(grass[kind] || grass.plain);
        shade.lerp(damp, clamp(-patch * 0.55)).lerp(gravel, clamp((patch - 0.27) * 0.64));
        shade.lerp(stone, clamp((Math.sqrt(dx * dx + dz * dz) - 0.29) * 1.6));
        shade.lerp(snow, clamp((h - 163 + patch * 21) / 41));
        shade.lerp(beach, clamp((3.1 - h + patch * 0.65) * 0.55));
        shade.lerp(gravel, clamp(1.1 - distances[a] * 0.3));
        shade.multiplyScalar(0.94 + 0.14 * noise(u / 5, v / 5)).toArray(rgb, a * 3);
      }
    // Narrow skirts cover the T-junction where different resolutions meet.
    let next = N * N;
    for (const [start, stride] of [
      [0, 1],
      [N - 1, N],
      [N * N - 1, -1],
      [N * N - N, -N],
    ]) {
      for (let i = 0; i < N; i++) {
        const a = start + i * stride,
          b = next++;
        xyz.set(xyz.subarray(3 * a, 3 * a + 3), 3 * b);
        xyz[b * 3 + 1] -= detail === 0 ? 2 : 18;
        normals.set(normals.subarray(3 * a, 3 * a + 3), 3 * b);
        rgb.set(rgb.subarray(3 * a, 3 * a + 3), 3 * b);
        uv.set(uv.subarray(2 * a, 2 * a + 2), 2 * b);
        if (i) indices.push(a - stride, a, b - 1, b - 1, a, b);
      }
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.BufferAttribute(xyz, 3));
    geom.setAttribute('color', new T.BufferAttribute(rgb, 3));
    geom.setAttribute('uv', new T.BufferAttribute(uv, 2));
    geom.setAttribute('normal', new T.BufferAttribute(normals, 3));
    geom.setIndex(indices);
    const mesh = new T.Mesh(geom, earth);
    mesh.userData.terrain = true;
    mesh.receiveShadow = detail === 0;
    group.add(mesh);
  }
  function dispose() {
    scene.remove(water);
    for (const resource of [earth, field, soil, sheet, ripples, lake]) resource.dispose();
  }
  return { build, update, dispose };
}
