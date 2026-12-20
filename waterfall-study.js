import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seed } from './terrain-designs.js';

// Local +Z points downstream. All designs fit the six-metre terrace in creek.js.
// Each drop describes its centre, lip height, landing height, lip depth, width and throw.
export const cascades = [
  [[0, 6, 0, 0, 6.4, 1.3]],
  [[-.65, 6, 3.65, -2.1, 3.7, 1.35], [.23, 3.65, 1.85, -.49, 4.8, 1.1],
    [-.18, 1.85, 0, .96, 5.6, 1.4]],
  [[-1.9, 6, 0, -.35, 1.95, 1.8], [1.6, 6, 0, -.1, 1.4, 1.05]],
];

const noise = `
  float hash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031,.11369,.13787));
    a += dot(a, a.yzx + 19.19);
    return fract((a.x + a.y) * a.z);
  }
  float grain(vec2 p) {
    vec2 a = floor(p), b = fract(p);
    b = b*b*(3.-2.*b);
    return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
               mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
  }`;
const output = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

function cliffMaterial() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .91 });
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 stone; varying float up;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n stone = position; up = normal.y;');
    shader.fragmentShader = 'varying vec3 stone; varying float up;\n' + noise + '\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
        vec2 st = vec2(stone.x + stone.z * .74, stone.y + stone.z * .24);
        float cracks = grain(st * vec2(2.,14.))*.55 + grain(st * 25.)*.3 + grain(st * 97.)*.15;
        float damp = smoothstep(.3, 1.65, stone.y);
        float moss = smoothstep(.51,.81, .34*up + .5*grain(st*1.3) + .42*cracks);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.092,.138,.031), moss);
        diffuseColor.rgb *= (.28 + cracks*1.3) * (.58 + .42*damp);`);
  };
  return mat;
}

// One indexed grid per curtain. Uniform time samples produce a parabolic
// trajectory and progressively longer streaks as the water accelerates.
function curtain([x, top, bottom, z, width, reach], clock) {
  const height = top - bottom;
  const duration = Math.sqrt(2 * height / 9.81);
  const geo = new T.PlaneGeometry(1, 1, 64, 32);
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i) - .5, t = 1 - uv.getY(i);
    const uneven = .085 * Math.sin(52 * u) + .045 * Math.sin(141 * u);
    const jet = reach * (1 + .13 * Math.sin(u * 17) + .075 * Math.sin(u * 36));
    position.setXYZ(i, x + u * width * (1 + .12 * t),
      top - (height + .11) * t * t + uneven * .29,
      z + jet * t + uneven * (1 + t));
  }
  const material = new T.ShaderMaterial({
    uniforms: { clock, width: { value: width }, duration: { value: duration } },
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = vec2(uv.x,1.-uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float clock, width, duration;
      varying vec2 coord;
      ${noise}
      void main() {
        float t = coord.y, seconds = clock * 4.2;
        float x = coord.x * width;
        float fall = t * duration - seconds;
        float channel = grain(vec2(x*4.,1.3))*.7 + grain(vec2(x*17.,4.))*.3;
        float turbulence = grain(vec2(x*5.,fall*8.))-.5;
        x += .13*t*t*turbulence + .016*sin(18.*t + x*6.);
        float flow = grain(vec2(x*11.,fall*4.))*.46 + grain(vec2(x*42.,fall*8.))*.34
                   + grain(vec2(x*115.,fall*21.))*.2;
        float density = flow + (channel-.5)*.77;
        float froth = smoothstep(.23,.93,density + .15*t);
        float mist = smoothstep(.82,1.,t) * (.55 + turbulence*.38);
        float edge = min(coord.x,1.-coord.x)*width;
        float alpha = smoothstep(.04,.48,density) * smoothstep(0.,.13,edge+.13*(flow-.6));
        vec3 deep = mix(vec3(.018,.109,.115),vec3(.055,.204,.23),t);
        vec3 water = mix(deep,vec3(.85,.96,1.),froth);
        water *= (.39+.61*grain(vec2(x*2.,fall*2.))) * (.72+.28*flow);
        water = mix(water,vec3(.77,.87,.92),mist);
        gl_FragColor = vec4(water,max(alpha*(.71+.22*froth),mist));
        ${output}
      }`,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.renderOrder = 1;
  return mesh;
}

function foam([x, , y, z, width, reach], clock) {
  const mat = new T.ShaderMaterial({
    uniforms: { clock }, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform float clock;
      ${noise}
      void main() {
        float d = length(v), t = 4.2*clock;
        vec2 p = vec2(v.x * 3., v.y + t * .48);
        float n = grain(p * 5.)*.57 + grain(p * 13.)*.28 + grain(p * 39.)*.15;
        float rim = sin(28.*d-6.*t+5.*n);
        float mass = 1.-smoothstep(.29,1.,d+.52*(n-.5));
        float alpha = mass*smoothstep(.04,.48, mass+n-.4+.11*rim);
        gl_FragColor = vec4(mix(vec3(.36,.69,.7),vec3(.96,1.,1.),n),alpha*.97);
        ${output}
      }`,
  });
  const pool = new T.Mesh(new T.PlaneGeometry(width * (y ? 1.12 : 1.52), y ? .88 : 3.15).rotateX(-Math.PI / 2), mat);
  pool.position.set(x, y + .035, z + reach + (y ? .03 : .27));
  pool.renderOrder = 2;
  return pool;
}

function spray(drops, clock, random) {
  const points = [], params = [];
  for (const [x, top, bottom, z, width, reach] of drops) {
    for (let j = 0; j < width * 85; j++) {
      points.push(x + (random() - .5) * width, bottom + .04, z + reach);
      params.push(random(), (random() - .5) * 1.8, random() * 1.7, (1 + random() * 3) * Math.sqrt((top - bottom) / 6));
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('splash', new T.Float32BufferAttribute(params, 4));
  const material = new T.ShaderMaterial({
    uniforms: { clock }, depthWrite: false, transparent: true,
    vertexShader: `
      uniform float clock;
      attribute vec4 splash;
      varying float opacity;
      void main() {
        float life = 2.*splash.w / 9.81;
        float f = fract(4.2*clock/life+splash.x);
        float age = f * life;
        vec3 shift = vec3(splash.y, splash.w - 4.905*age, splash.z) * age;
        vec4 eye = modelViewMatrix * vec4(position + shift,1.);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp((20.+80.*splash.x)/-eye.z,1.,26.);
        opacity = (1.-f)*.7;
      }`,
    fragmentShader: `
      varying float opacity;
      void main() {
        float r = length(gl_PointCoord - .5);
        gl_FragColor = vec4(.92,.98,1.,opacity*(1.-smoothstep(.03,.5,r)));
        ${output}
      }`,
  });
  const mist = new T.Points(geo, material);
  mist.renderOrder = 3;
  return mist;
}

export function createWaterfall(index, clock, inlet = null) {
  const random = seed(518 + 65 * index);
  const root = new T.Group();
  const drops = cascades[index];
  const stones = [], leaves = [];
  function rock(x, y, z, w, h, d, column = false) {
    const geo = new T.CylinderGeometry(.88, 1, 2, column ? 6 : 8, 2).toNonIndexed();
    const p = geo.attributes.position;
    const phase = random() * 8;
    const color = new T.Color(index === 2 ? 0x525760 : index === 1 ? 0x807062 : 0x68655b);
    color.multiplyScalar(.55 + random() * .7);
    const colors = [];
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i), b = p.getY(i), c = p.getZ(i);
      const rough = 1 + (column ? .08 : .25) * Math.sin(26*a + 32*b + 19*c + phase);
      p.setXYZ(i, a * rough, b + (column ? .048 : Math.min(.16, .095 / h)) * Math.cos(5*a + 6*c + phase), c * rough);
      colors.push(...color.toArray());
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.rotateY(phase).scale(w, h, d).translate(x, y, z);
    geo.computeVertexNormals();
    stones.push(geo);
    if (y + h < .25 || column || Math.abs(x) < 3) return;
    for (let j = 0; j < 28; j++) {
      const a = random() * 6.28, length = .12 + random() * .46;
      const u = x + Math.sin(a) * w * .5, v = z + Math.cos(a) * d * .6;
      leaves.push(u-.045,y+h-.09,v, u+.045,y+h-.09,v, u+.26*Math.sin(a),y+h+length,v+.26*Math.cos(a));
    }
  }
  const lip = drops[0][3];
  for (let j = -10; j <= 10; j++) {
    const x = j * 1.15;
    const edge = Math.abs(x) > 3.4;
    const h = edge ? 5.4 + random() * 3.6 : 5.84;
    rock(x, h / 2 - .4, lip - 2.45, 1.46, h / 2 + .4, 1.95, index === 2);
    for (let k = 0; k < 6; k++) {
      rock(x, k + .27, lip - 1.16 - random() * .38, 1.07, .65, .9);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 65; i++) {
      const x = side * (3.7 + random() * 6.5), z = lip + random() * 6.9;
      const h = (1 - (z - lip) / 7) * (5.5 + random() * 3.8);
      const w = .41 + random() * .82;
      if (index === 2) rock(x, h * .5 - .5, z, w, h*.5+.5, w, true);
      else for (let j = 0; j < h; j += 1.03) rock(x, j, z, w, .52 + random() * .44, w * 1.08);
    }
  }
  if (index === 2) {
    for (let j = 0; j < 12; j++) {
      const h = 4 + random() * 3.4;
      rock((random() - .5) * 1.05, h / 2 - .3, random() * 1.5 - .3, .49, h / 2 + .3, .6, true);
    }
  }
  // Break the pool edge with dark, partly submerged boulders.
  for (let i = 0; i < 54; i++) {
    const w = .12 + .52 * random();
    rock((i % 2 ? 1 : -1) * (2.7 + random() * 1.85), -.07, .6 + 5.1 * random(), w, w * .72, w);
  }
  const ledge = new T.MeshStandardMaterial({ color: 0x407f80, roughness: .32 });
  for (const drop of drops) {
    const [x, top, , z, width] = drop;
    for (let k = -3; k <= 3; k++) {
      rock(x + k * width / 6, top / 2 - .18, z - .88, width / 4, top / 2 + .1, .83);
    }
    if (!inlet || top < 6) {
      const shelf = new T.Mesh(new T.PlaneGeometry(width, 2.6).rotateX(-Math.PI / 2), ledge);
      shelf.position.set(x, top, z - 1.3);
      root.add(shelf);
    }
    root.add(curtain(drop, clock), foam(drop, clock));
  }
  const rockGeometry = mergeGeometries(stones);
  if (inlet) {
    const p = rockGeometry.attributes.position;
    // Cut a shallow channel through the back of the cliff at the upper lip.
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      if (z > -.3 || Math.abs(p.getX(i)) > 3.1 || p.getY(i) < 5.76) continue;
      if (index === 2 && Math.abs(p.getX(i)) < .75 && z > -1.9) continue;
      p.setY(i, 5.76);
    }
    rockGeometry.computeVertexNormals();
  }
  const cliff = new T.Mesh(rockGeometry, cliffMaterial());
  cliff.castShadow = cliff.receiveShadow = true;
  const grass = new T.BufferGeometry();
  grass.setAttribute('position', new T.Float32BufferAttribute(leaves, 3));
  grass.computeVertexNormals();
  const tufts = new T.Mesh(grass, new T.MeshLambertMaterial({ side: T.DoubleSide, color: 0x768530 }));
  root.add(cliff, tufts, spray(drops, clock, random));
  return root;
}
