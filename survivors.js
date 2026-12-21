import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export const survivors = [
  'andre',
  'priya',
  'carlos',
  'emma',
  'ryan',
  'hannah',
  'leo',
  'mei',
  'ethan',
  'noah',
];
export const title = (name) => (name === 'andre' ? 'André' : name[0].toUpperCase() + name.slice(1));
export const groups = {
  'Motion capture': ['Idle', 'Walk', 'Wave'],
  Movement: ['Patrol', 'Jog', 'Sprint', 'Crouch', 'Carry'],
  Survival: ['Pickup', 'Search', 'Repair', 'Chop', 'Throw'],
  Combat: ['Cross', 'Hook', 'Hit'],
};
export const moves = Object.values(groups).flat();

const assets = import.meta.glob('./assets/casting/*.{glb,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const portrait = (id) => assets['./assets/casting/' + id + '.webp'];
export const finishes = {
  Weathered: '#b79973',
  Forest: '#778762',
  Ash: '#727982',
  Rust: '#ae6244',
  Original: '#eee3ca',
};
export function identity(input) {
  const id = survivors.includes(input?.id) ? input.id : survivors[0];
  const finish =
    typeof input?.finish === 'string' && Object.hasOwn(finishes, input.finish) ? input.finish : 'Weathered';
  const name =
    typeof input?.name === 'string' && input.name.trim() ? input.name.trim().slice(0, 22) : title(id);
  return { id, finish, name };
}
export async function loadSurvivor(id) {
  if (!survivors.includes(id)) throw Error('Unknown survivor');
  const model = await new GLTFLoader().loadAsync(assets['./assets/casting/' + id + '.glb']);
  model.survivorId = id;
  return model;
}
// Shape the shoulder webbing against each jacket in its rest pose.
export function positionPack(mount, pack) {
  const height = mount.userData.shoulderHeight;
  const size = new T.Box3().setFromObject(pack, true).getSize(new T.Vector3());
  pack.rotation.y = Math.PI;
  pack.position.set(0, -size.y * 0.5 + height - 0.235, -0.078 - size.z * 0.38);
  mount.add(pack);
}
export function fitHarness(actor, mount, pack) {
  const narrow = actor.getObjectByName('LeftArm').getWorldPosition(new T.Vector3()).x < 0.19;
  const height = narrow ? 0.165 : 0.205;
  mount.userData.shoulderHeight = height;
  if (pack) positionPack(mount, pack);
  const jacket = actor.getObjectByName('Outfit_original');
  actor.updateMatrixWorld(true);
  const center = mount.getWorldPosition(new T.Vector3());
  const ray = new T.Raycaster();
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: T.DoubleSide });
  for (const sign of [-1, 1]) {
    const points = [];
    for (let i = 0; i <= 24; i++) {
      const angle = Math.PI * (i / 24);
      const normal = new T.Vector3(0, Math.sin(angle), -Math.cos(angle));
      const origin = new T.Vector3(sign * (narrow ? 0.104 : 0.124), height - 0.13, 0);
      ray.set(origin.clone().add(center).addScaledVector(normal, 0.4), normal.clone().negate());
      const hit = ray.intersectObject(jacket, false)[0];
      points.push(origin.addScaledVector(normal, hit ? 0.415 - hit.distance : 0.14));
    }
    points.unshift(new T.Vector3(0.11 * sign, 0.025, -0.18));
    points.push(
      new T.Vector3(sign * (narrow ? 0.132 : 0.152), -0.019, narrow ? 0.072 : 0.108),
      new T.Vector3(sign * (narrow ? 0.14 : 0.175), -0.085, 0.018),
      new T.Vector3(0.127 * sign, -0.15, -0.17)
    );
    const path = new T.CatmullRomCurve3(points);
    const position = [],
      index = [],
      colors = [];
    const profile = [-1, -0.9, -0.76, -0.62, 0.62, 0.76, 0.9, 1];
    for (const [i, p] of path.getSpacedPoints(72).entries()) {
      const buckle = i >= 38 && i <= 41;
      const width = i > 41 ? 0.012 : buckle ? 0.025 : 0.021;
      const twist = T.MathUtils.smoothstep(i, 39, 51) * Math.PI * 0.5 * sign;
      for (const [j, u] of profile.entries()) {
        position.push(p.x + u * width * Math.cos(twist), p.y + u * width * Math.sin(twist), p.z);
        const shade = buckle
          ? 0x25231b
          : Math.abs(u) === 0.76
            ? 0x827356
            : Math.abs(u) > 0.8
              ? 0x352f23
              : 0x554933;
        colors.push(...new T.Color(shade).toArray());
        const a = i * profile.length + j,
          b = a - profile.length;
        if (i && j) index.push(b - 1, b, a - 1, a - 1, b, a);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    mount.add(new T.Mesh(geometry, material));
  }
}

// Wear affects clothing only. Keep the original albedo available for comparison.
export function dress(actor, finish) {
  if (!actor) return;

  actor.traverse((node) => {
    if (!node.isMesh || node.name !== 'Outfit_original') return;
    if (!node.userData.original) {
      node.userData.original = node.material;
      const fabric = node.material.clone();
      fabric.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
          #include <map_fragment>
          vec2 uv = vMapUv * 240.;
          float grit = fract(sin(dot(floor(uv),vec2(12.9898,78.233)))*43758.5453);
          float luma = dot(diffuseColor.rgb,vec3(.3,.55,.15));
          vec3 worn = mix(diffuseColor.rgb, vec3(luma),.6) * vec3(.79,.81,.68);
          diffuseColor.rgb = worn * (.83 + grit*.23) + smoothstep(.96,1.,grit)*vec3(.019,.016,.009);
        `
        );
      };
      node.userData.fabric = fabric;
    }
    node.material = finish === 'Original' ? node.userData.original : node.userData.fabric;
    node.userData.fabric.color.set({ Forest: 0x9dc38c, Ash: 0x9199a7, Rust: 0xf7996d }[finish] ?? 0xffffff);
  });
}
export function release(root) {
  if (!root) return;
  const textures = new Set();
  root.traverse((n) => {
    if (!n.isMesh) return;
    n.geometry.dispose();
    n.skeleton?.dispose();
    for (const m of new Set([n.material, n.userData.fabric, n.userData.original])) {
      if (!m) continue;
      for (const value of Object.values(m)) if (value?.isTexture) textures.add(value);
      m.dispose();
    }
  });
  for (const texture of textures) {
    texture.dispose();
    texture.image?.close?.();
  }
}
