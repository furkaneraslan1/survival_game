import { waterwaysPlan } from './generation.mjs';
import { valleys, valleyAt, valleyGround, streamDepth, riverWidthAt, streamX, course, rockBarrier } from './valleys.mjs';
import { cascades, createWaterfall } from './waterfall-study.js';
import { waterStyle } from './terrain-regions.mjs';
import { regionTexture } from './region-textures.js';
import * as THREE from 'three';

const start = 155, end = 307;
const source = 365;
export const falls = [90, 210];
const smooth = THREE.MathUtils.smoothstep;
const { phase, links: offsets } = waterwaysPlan;
export const riverZ = x => 264 + 5 * Math.sin(x * .062) + 2 * Math.sin(x * .12) +
  3 * Math.sin(x * .047 + phase) * smooth(x, 65, 110);
const riverWidth = x => 6.7 + 1.3 * Math.sin(x * .11) + 2 * Math.cos(x * .045);
export function nearFalls(x, z) {
  return falls.some(edge => x > edge - 19 && x < edge + 4 && Math.abs(z - riverZ(edge)) < 17);
}
export const ledges = falls.map(x => [x + 18, riverZ(x + 18) + 24]);

// Each rock face spans one 2.5 m terrain cell, with a walkable route around either end.
function terrace(x) {
  return 6 * (THREE.MathUtils.clamp((x - falls[0]) / 2.5, 0, 1) +
    THREE.MathUtils.clamp((x - falls[1]) / 2.5, 0, 1));
}
export function waterLevel(x, z = 0) {
  const v = valleyAt(x, z);
  if (v) return v.base + (z < v.z - 3 ? 6 : 0) - .12;
  const link = linkAt(x, z);
  return (link ? link.level : terrace(x)) - .12;
}
export function atCliff(x, z) {
  return rockBarrier(x, z) || falls.some(edge => x > edge && x < edge + 2.5 && Math.abs(z - riverZ(edge)) < 32);
}
export function riverTerrain(x, z, height) {
  const v = valleyAt(x, z);
  if (v) height = valleyGround(v, x, z, height);
  const link = linkAt(x, z);
  if (link) {
    const edge = Math.abs(link.side(x, z) - link.line(link.along(x, z)));
    // Match the Blackwood terrace at the fork and blend into the eastern bank.
    const shoulder = link.level ? 35 - 22 * smooth(x - source, 0, 85) : 13;
    const factor = 1 - smooth(edge, shoulder, link.level ? 66 : 28);
    return height + (link.level - height) * factor;
  }
  if (x < 17 || x > source + 42 || z < 190 || z > 340) return height;
  const edge = Math.abs(z - riverZ(x));
  const weight = (1 - smooth(edge, 35, 66)) * (1 - smooth(x, source, source + 42));
  // Gradually fan the cliff into an uphill trail at the edges of the valley.
  const trail = smooth(edge, 22, 34);
  const slope = 6 * (smooth(x, falls[0] - 12, falls[0] + 14) + smooth(x, falls[1] - 12, falls[1] + 14));
  return THREE.MathUtils.lerp(height, THREE.MathUtils.lerp(terrace(x), slope, trail), weight);
}
export const creekX = z => 20 + 6 * smooth(z, 322, 342) + 3.4 * Math.sin(z * .078) + 1.4 * Math.sin(z * .16) +
  1.7 * Math.sin(z * .071 + phase) * smooth(Math.abs(z - 237), 15, 37);
export const creekWidth = z => 4.6 + .8 * Math.cos(z * .13) + .6 * Math.sin(z * .21);

// A distributary takes water from the east at the upper terrace, splits
// around the forest island and rejoins the diagonal downstream.
function connector(points, level, width, horizontal, wander) {
  const line = course(points, wander);
  const along = horizontal ? (x, z) => x : (x, z) => z;
  const side = horizontal ? (x, z) => z : (x, z) => x;
  return { from: points[0][0], to: points.at(-1)[0], line, level, width, horizontal, along, side };
}
const links = [
  connector([[365,riverZ(365)],[470,244 + offsets[0]],[730,66 + offsets[1]],[1030,122 + offsets[2]],[1410,100]], 12, 6, true, .75),
  connector([[start, creekX(start)],[171,54 + offsets[3]],[228,69 + offsets[4]],[264,61]], 0, 5, false, 0),
  connector([[end, creekX(end)],[355,69],[526,129 + offsets[5]],[704,161 + offsets[3]],[840,230]], 0, 6, false, .6),
];
function linkAt(x, z) {
  if (x < 6 || z < 0 || z > 850) return null;
  for (const link of links) {
    if (link === links[1] && x >= 84) continue;
    const u = link.along(x, z);
    if (u < link.from || u > link.to) continue;
    if (Math.abs(link.side(x,z) - link.line(u)) < (link.level ? 68 : 28)) return link;
  }
  return null;
}
export function creekDepth(x, z) {
  const v = valleyAt(x, z);
  let branch = v ? streamDepth(v, x, z) : 0;
  const link = linkAt(x, z);
  if (link) {
    const edge = Math.abs(link.side(x,z) - link.line(link.along(x,z))) / link.width;
    branch = Math.max(branch, .76 * (1 - smooth(edge, .28, 1.32)));
  }
  if (x >= 17 && x < source && z > 240 && z < 290) {
    const edge = Math.abs(z - riverZ(x)) / riverWidth(x);
    branch = Math.max(branch, .84 * smooth((x - 17) * 3, 0, 10) * (1 - smooth(edge, .3, 1.34)));
  }
  if (z < start || z > end || x < 7 || x > 40) return branch;
  const edge = Math.abs(x - creekX(z)) / creekWidth(z);
  return Math.max(branch, .68 * (1 - smooth(edge, .22, 1.34)));
}

// Reuse the same world-space bank paths for the minimap and the zoomable map.
let waterways;
function bankPaths() {
  const paths = [];
  function ribbon(from, to, step, centre, width, horizontal = false) {
    const path = new Path2D();
    const count = Math.ceil((to - from) / step);
    for (const side of [-1, 1]) for (let i = 0; i <= count; i++) {
      const u = THREE.MathUtils.lerp(from, to, side < 0 ? i / count : 1 - i / count);
      const across = centre(u) + side * width(u);
      path.lineTo(horizontal ? u : across, horizontal ? across : u);
    }
    path.closePath();
    paths.push(path);
  }
  for (const v of valleys) ribbon(v.from, v.to, 4, z => streamX(v, z - v.z), z => riverWidthAt(v, z));
  for (const link of links) ribbon(link.from, link.to, 2, link.line, () => link.width, link.horizontal);
  ribbon(start, end, 2, creekX, creekWidth);
  ribbon(21, source, 2, riverZ, riverWidth, true);
  return paths;
}

export function drawCreek(ctx, project = x => x) {
  waterways ??= bankPaths();
  ctx.save();
  const scale = project(1) - project(0);
  ctx.translate(project(0), project(0));
  ctx.scale(scale, scale);
  ctx.fillStyle = '#559da8';
  for (const path of waterways) ctx.fill(path);
  ctx.restore();
  drawFalls(ctx, project, falls.map(edge => ({ x: edge, z: riverZ(edge) })));
}

export function drawFalls(ctx, project, sites = valleys) {
  ctx.save();
  for (const site of sites) {
    const x = project(site.x), y = project(site.z);
    ctx.fillStyle = '#163e4c';
    ctx.fillRect(x - 5, y - 6, 10, 12);
    ctx.fillStyle = '#e0fbff';
    for (const offset of [-3, 1]) ctx.fillRect(x + offset, y - 4, 2, 8);
    if (site.code) {
      ctx.font = 'bold 13px Arial';
      ctx.textAlign = 'left';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#163e4c';
      ctx.strokeText(site.code, x + 9, y + 4);
      ctx.fillText(site.code, x + 9, y + 4);
    }
  }
  ctx.restore();
}

// The banks intersect the water mesh. Two scrolling normal samples give the
// current a changing sky reflection without a second scene render.
export function addCreek(scene) {
  const reaches = [0, 1, 2].map(waterStyle);
  const clock = { value: 0 };
  const rings = Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, -10));
  const surface = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      current: { value: new THREE.Vector2(0, -.3) },
      reach: { value: -1 }, rings: { value: rings }, flowTime: clock,
      low: { value: regionTexture(reaches[0].code) },
      middle: { value: regionTexture(reaches[1].code) },
      high: { value: regionTexture(reaches[2].code) },
      tint: { value: reaches.map(style => new THREE.Color(style.color)) },
      waveScale: { value: new THREE.Vector3(...reaches.map(style => style.size / 7)) },
      strength: { value: new THREE.Vector3(...reaches.map(style => style.distortion / 1.6)) } },
    vertexShader: `
      varying vec3 point;
      #include <fog_pars_vertex>
      void main() {
        point = (modelMatrix * vec4(position, 1.)).xyz;
        vec4 mvPosition = viewMatrix * vec4(point, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float flowTime;
      uniform vec3 rings[4];
      uniform int reach;
      uniform vec2 current;
      uniform sampler2D low, middle, high;
      uniform vec3 tint[3], waveScale, strength;
      vec2 waves(sampler2D tex, vec2 uv, vec2 drift) {
        return texture2D(tex, uv * vec2(.105,.17) + drift * .17).xy
             + texture2D(tex, uv * vec2(.17,.23) + drift.yx * .08).yx - 1.;
      }
      varying vec3 point;
      #include <fog_pars_fragment>
      float noise(vec2 p) {
        vec2 i = floor(p), q = fract(p);
        q = q * q * (3. - 2. * q);
        vec4 cells = dot(i, vec2(1., 57.)) + vec4(0., 1., 57., 58.);
        vec4 h = fract(sin(cells) * 4375.54);
        return mix(mix(h.x,h.y,q.x), mix(h.z,h.w,q.x), q.y);
      }
      void main() {
        vec2 uv = point.xz;
        vec2 drift = reach >= 0 ? current * flowTime : mix(vec2(.02, -.22), vec2(.32, .01), smoothstep(20.,32.,point.x)) * flowTime;
        // Change reaches at the plunge faces, where foam hides the boundary.
        vec2 ripple;
        vec3 waterTint;
        if (reach == 0 || (reach < 0 && point.x < ${falls[0] + 1.25})) {
          ripple = waves(low, uv * waveScale.x, drift) * strength.x;
          waterTint = tint[0];
        } else if (reach == 1 || (reach < 0 && point.x < ${falls[1] + 1.25})) {
          ripple = waves(middle, uv * waveScale.y, drift) * strength.y;
          waterTint = tint[1];
        } else {
          ripple = waves(high, uv * waveScale.z, drift) * strength.z;
          waterTint = tint[2];
        }
        for (int i = 0; i < 4; i++) {
          float age = flowTime - rings[i].z;
          if (age > 1.) continue;
          vec2 delta = uv - rings[i].xy;
          float r = length(delta);
          float front = r - age * 1.35;
          ripple += delta / max(.01,r) * cos(front * 32.) * exp(-front * front * 26.) * .5 * (1. - age);
        }
        vec3 n = normalize(vec3(ripple.x, 2.1, ripple.y));
        vec3 eye = normalize(cameraPosition - point);
        float fresnel = pow(1. - clamp(dot(n, eye), 0., 1.), 3.);
        float sparkle = pow(max(0., dot(reflect(-eye,n),normalize(vec3(.3,.48,-.82)))), 96.);
        // Approximate the dark bank below the sky without a reflection pass.
        float treeline = noise(uv * .29 + ripple * .85);
        float sky = smoothstep(.28, .86, fresnel + .5 * (treeline - .5) + ripple.y * .27);
        vec3 reflection = mix(vec3(.043,.083,.055), vec3(.48,.62,.69), sky);
        vec3 color = mix(waterTint, reflection, .08 + fresnel * .68);
        color += .05 * ripple.y;
        float dx = min(abs(point.x - ${falls[0]}.), abs(point.x - ${falls[1]}.));
        float face = abs(normalize(cross(dFdx(point), dFdy(point))).x);
        float foam = 0.;
        if (reach < 0 && dx < 5.) {
          vec2 flow = vec2(point.z * 3., point.y + flowTime * 5.);
          float streaks = noise(flow * vec2(.85,.22)) * .56 + noise(flow * vec2(5.,.6)) * .44;
          float bubbles = noise(uv * 4. + flowTime * 1.35);
          float pool = (1. - smoothstep(.1, 4., dx + ripple.x * 2.)) * bubbles;
          foam = mix(pool, smoothstep(.26,.84,streaks + ripple.y * .21), face);
          color = mix(color, vec3(.026,.15,.165), face);
          color = mix(color, vec3(.82,.94,.97), foam);
        }
        gl_FragColor = vec4(color + sparkle * .54, min(1., .77 + fresnel * .18 + foam + face));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(33, end - start + 6), surface);
  water.rotation.x = -Math.PI / 2;
  water.position.set(22, waterLevel(22), (end + start) / 2);
  scene.add(water);
  // Split the original sheet at the junction so the transparent meshes never overlap.
  const join = 38.5;
  const step = 2.5;
  const segments = Math.round((source - Math.floor(join / step) * step) / step);
  const ribbon = new THREE.PlaneGeometry(1, 1, segments, 1).rotateX(-Math.PI / 2);
  const vertices = ribbon.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const column = i % (segments + 1);
    const x = column ? Math.floor(join / step) * step + column * step : join;
    vertices.setXYZ(i, x, waterLevel(x), riverZ(x) + Math.sign(vertices.getZ(i)) * 16);
  }
  const river = new THREE.Mesh(ribbon, surface);
  scene.add(river);
  // Small, camera-facing spray particles near each plunge pool share a single draw.
  const drops = new THREE.BufferGeometry();
  const points = [], seeds = [];
  for (const edge of falls) for (let i = 0; i < 130; i++) {
    const seed = (i * .61803399) % 1;
    points.push(edge - .13, waterLevel(edge), riverZ(edge) + (seed - .5) * riverWidth(edge) * 1.8);
    seeds.push((i * .3721) % 1, (i * .737) % 1);
  }
  drops.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  drops.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 2));
  const spray = new THREE.Points(drops, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: clock },
    vertexShader: `
      uniform float time;
      attribute vec2 seed;
      varying float fade;
      void main() {
        float t = fract(seed.x + time * (1.1 + seed.y));
        vec3 p = position + vec3(-t * (1. + seed.y), 4. * t * (1. - t) * (.22 + seed.y), 0.);
        vec4 v = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * v;
        gl_PointSize = clamp(220. * (.5 + t) / max(1.,-v.z), 1., 80.);
        fade = (1. - t) * (1. - smoothstep(38.,80.,-v.z));
      }`,
    fragmentShader: `
      varying float fade;
      void main() {
        float r = length(gl_PointCoord - .5);
        gl_FragColor = vec4(.88,.97,1., fade * .58 * (1. - smoothstep(0.,.5,r)));
      }`,
  }));
  scene.add(spray);
  // Each remote ribbon stops at the rock lip. No vertical water sheet
  // behind the cascades, and no second shader program for the other valleys.
  const waterfallClock = { value: 0 };
  const tributaries = valleys.map((v, index) => {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...surface.uniforms, reach: { value: v.water },
        current: { value: new THREE.Vector2(index === 0 ? -.2 : -.05, -.3) } },
      vertexShader: surface.vertexShader, fragmentShader: surface.fragmentShader,
    });
    const group = new THREE.Group();
    group.name = v.code + '-stream';
    const inlet = -6;
    const halfSpan = d => riverWidthAt(v, d + v.z) * 1.34 + 1.6;
    for (const [from, to, y] of [[v.from - v.z, inlet, 6], [-1.5, v.to - v.z, 0]]) {
      const sections = Math.ceil((to - from) / 180);
      for (let section = 0; section < sections; section++) {
        const count = Math.ceil((to - from) / sections / 1.5);
        const geometry = new THREE.PlaneGeometry(1, 1, 1, count);
        const p = geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const d = THREE.MathUtils.lerp(from, to, (section + Math.floor(i / 2) / count) / sections);
          p.setXYZ(i, streamX(v, d) + (i % 2 ? 1 : -1) * halfSpan(d),
            v.base + y - .12, v.z + d);
        }
        group.add(new THREE.Mesh(geometry, material));
      }
    }
    // The two forks share the upstream edge. The rock under each curtain
    // hides its tapered sides while the current continues over the lip.
    const lips = cascades[index].filter(drop => drop[1] === 6);
    lips.forEach(([x, , , z, width], i) => {
      const geo = new THREE.PlaneGeometry(1, 1, 1, 5);
      const p = geo.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const side = j % 2, t = Math.floor(j / 2) / 5;
        const start = ((i + side) / lips.length * 2 - 1) * halfSpan(inlet);
        const end = x + (side - .5) * width;
        p.setXYZ(j, v.x + THREE.MathUtils.lerp(start, end, t), v.base + 5.88,
          v.z + THREE.MathUtils.lerp(inlet, z + .04, t));
      }
      group.add(new THREE.Mesh(geo, material));
    });
    for (const mesh of group.children) mesh.geometry.computeBoundingBox();
    scene.add(group);
    let cascade;
    return position => {
      const dx = Math.abs(position.x - v.x), dz = position.z - v.z;
      group.visible = false;
      if (position.y > -2) for (const mesh of group.children) {
        mesh.visible = mesh.geometry.boundingBox.distanceToPoint(position) < 350;
        group.visible ||= mesh.visible;
      }
      const visible = group.visible && dx * dx + dz * dz < 240 ** 2;
      if (visible && !cascade) {
        cascade = createWaterfall(index, waterfallClock, true);
        cascade.name = v.code;
        cascade.position.set(v.x, v.base - .12, v.z);
        scene.add(cascade);
      }
      if (cascade) cascade.visible = visible;
    };
  });
  for (const link of links) {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...surface.uniforms, reach: { value: link.level ? 2 : 0 },
        current: { value: link.horizontal ? new THREE.Vector2(.32, 0) : new THREE.Vector2(-.08, -.3) } },
      vertexShader: surface.vertexShader, fragmentShader: surface.fragmentShader,
    });
    for (let a = link.from; a < link.to; a += 150) {
      const n = Math.min(150, link.to - a);
      const geo = new THREE.PlaneGeometry(1, 1, 1, n);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = a + Math.floor(i / 2);
        const side = (i % 2 ? 1 : -1) * (link.width * 1.4 + 1);
        p.setXYZ(i, link.horizontal ? u : link.line(u) + side, link.level - .121,
          link.horizontal ? link.line(u) - side : u);
      }
      scene.add(new THREE.Mesh(geo, material));
    }
  }
  let next = 0;
  return (time, position) => {
    water.visible = position.y > -2 && Math.abs(position.x - 20) < 360 && position.z > start - 350 && position.z < end + 350;
    river.visible = position.y > -2 && position.x > -300 && position.x < source + 350 && Math.abs(position.z - 264) < 370;
    spray.visible = river.visible && falls.some(x => Math.abs(x - position.x) < 86 && Math.abs(riverZ(x) - position.z) < 86);
    clock.value = time;
    waterfallClock.value = time / 4.2;
    for (const update of tributaries) update(position);
    const last = rings[(next + rings.length - 1) % rings.length];
    if (position.y >= waterLevel(position.x, position.z) || time - last.z < .25 || !creekDepth(position.x, position.z)) return;
    if (Math.hypot(position.x - last.x, position.z - last.y) < .42 && time - last.z < 1.5) return;
    rings[next].set(position.x, position.z, time);
    next = (next + 1) % rings.length;
  };
}
