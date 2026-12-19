import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const urls = import.meta.glob('./assets/supplies/*.glb', { eager: true, query: '?url', import: 'default' });
const palette = {
  woodBark: 0x594636, woodBarkDark: 0x615143, leafsDark: 0x46644c, leafsGreen: 0x68783c,
  grass: 0x7b8946, wood: 0x866045, carpet: 0x74453b, stone: 0x77746b, rock: 0x77746b,
};
const lootModels = {
  smallPack: ['smallPack', .44], largePack: ['largePack', .59],
  medkit: ['medkit', .38], bandage: ['bandage', .31], salvage: ['salvage', .53],
  axe: ['axe', .78], knife: ['knife', .4],
  water: ['water', .34], soda: ['soda-can', .22], food: ['can', .23],
  apple: ['apple', .19], bread: ['bread', .36], milk: ['carton', .32], chocolate: ['chocolate-wrapper', .27],
};

export function lootModel(assets, type, held = false) {
  const [name, length] = lootModels[type];
  const mesh = assets[name].clone();
  mesh.scale.multiplyScalar(length);
  if (type === 'knife' || type === 'axe') {
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(type === 'axe' ? -.055 : .006, held ? 0 : mesh.scale.z / 2 + .008,
      held ? length * .22 : length / 2);
  }
  return mesh;
}

// Bake the untextured kits into one vertex-colored geometry per asset.
export async function loadSupplies() {
  const loader = new GLTFLoader();
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93 });
  const entries = await Promise.all(Object.entries(urls).map(async ([path, url]) => {
    const name = path.split('/').pop().slice(0, -4);
    const { scene } = await loader.loadAsync(url);
    scene.updateMatrixWorld();
    const parts = [];
    let texture;
    scene.traverse(node => {
      if (!node.isMesh) return;
      const geometry = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
      geometry.applyMatrix4(node.matrixWorld);
      const { material } = node;
      if (name.startsWith('tree_') && material.name.startsWith('woodBark')) {
        geometry.scale(.72, 1, .72);
      }
      if (material.map) texture = material.map;
      else {
        for (const key of Object.keys(geometry.attributes)) {
          if (key !== 'position' && key !== 'normal') geometry.deleteAttribute(key);
        }
        const color = new THREE.Color(palette[material.name] ?? material.color).multiplyScalar(.82);
        const rgb = new Float32Array(geometry.attributes.position.count * 3);
        for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
        geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
      }
      parts.push(geometry);
    });
    const geometry = mergeGeometries(parts);
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    geometry.translate(-center.x, -bounds.min.y, -center.z);
    geometry.scale(1 / size.x, 1 / size.y, 1 / size.z);
    const material = texture ? new THREE.MeshStandardMaterial({ map: texture }) : matte;
    if (name === 'soda-bottle') material.color.setHex(0x80cfff);
    const model = new THREE.Mesh(geometry, material);
    model.scale.copy(size).divideScalar(Math.max(size.x, size.y, size.z));
    model.castShadow = model.receiveShadow = true;
    return [name, model];
  }));
  return Object.fromEntries(entries);
}
