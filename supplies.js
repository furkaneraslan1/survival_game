import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { fitModel, selectedUrl } from './selected-models.js';

const urls = import.meta.glob(['./assets/supplies/*.glb', '!./assets/supplies/{smallPack,soda-bottle}.glb'], { eager: true, query: '?url', import: 'default' });
const palette = {
  woodBark: 0x594636, woodBarkDark: 0x615143, leafsDark: 0x46644c, leafsGreen: 0x68783c,
  grass: 0x7b8946, wood: 0x866045, carpet: 0x74453b, stone: 0x77746b, rock: 0x77746b,
};
// These GLBs are baked at gameplay scale with the grip at the origin.
export const fieldTools = {
  KN01: { duration: .45, impact: .18, stab: true },
  KN13: { duration: .67, impact: .29 },
  AX01: { duration: .69, impact: .32, axe: true },
  AX03: { duration: .81, impact: .39, axe: true },
  AX05: { duration: .98, impact: .46, axe: true, damage: 3 },
};
const lootModels = {
  smallPack: ['largePack', .44], largePack: ['expeditionPack', .59],
  medkit: ['medkit', .38], bandage: ['bandage', .31], salvage: ['salvage', .53],
  bat: ['bat', .84], crowbar: ['crowbar', .73], axe: ['axe', .78], knife: ['knife', .4],
  water: ['water', .34], soda: ['soda-can', .22], food: ['can', .23],
  apple: ['apple', .19], bread: ['bread', .36], milk: ['carton', .32], chocolate: ['chocolate-wrapper', .27],
};

export function lootModel(assets, type, held = false) {
  if (fieldTools[type]) {
    const mesh = assets[type].clone();
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }
  const [name, length] = lootModels[type];
  const mesh = assets[name].clone();
  mesh.scale.multiplyScalar(length);
  if (['knife', 'axe', 'bat', 'crowbar'].includes(type)) {
    mesh.rotation.x = -Math.PI / 2;
    const halfDepth = new THREE.Box3().setFromObject(mesh, true).getSize(new THREE.Vector3()).y / 2;
    mesh.position.set(0, held ? 0 : halfDepth + .008, held ? length * .22 : length / 2);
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
    const model = new THREE.Mesh(geometry, material);
    model.scale.copy(size).divideScalar(Math.max(size.x, size.y, size.z));
    model.castShadow = model.receiveShadow = true;
    return [name, model];
  }));
  const assets = Object.fromEntries(entries);
  assets.expeditionPack = assets.largePack;
  assets.fieldAxe = assets.axe;
  loader.setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(Object.keys(fieldTools).map(async code => {
    const { scene } = await loader.loadAsync(selectedUrl(code));
    assets[code] = scene;
  }));
  const upgrades = { bat: 'W9', crowbar: 'W7', axe: 'W3', knife: 'W4', medkit: 'L2', bandage: 'L5', water: 'L9', can: 'L7', expeditionPack: 'E3' };
  await Promise.all(Object.entries(upgrades).map(async ([name, code]) => {
    try {
      const { scene } = await loader.loadAsync(selectedUrl(code));
      const model = fitModel(scene);
      if (name === 'crowbar') {
        model.rotation.x = -Math.PI / 2;
        const pivot = new THREE.Group();
        pivot.add(model);
        const bounds = new THREE.Box3().setFromObject(model, true);
        model.position.set(0, -bounds.min.y, -bounds.getCenter(new THREE.Vector3()).z);
        assets[name] = pivot;
      } else if (name === 'axe' || name === 'knife') {
        // Both blades must point along local +Y before the grip transform.
        model.children[0].position.y -= new THREE.Box3().setFromObject(model, true).getCenter(new THREE.Vector3()).y / model.scale.y;
        model.rotation.z = name === 'axe' ? Math.PI / 2 : -Math.PI / 2;
        if (name === 'axe') model.rotateX(Math.PI / 2);
        const pivot = new THREE.Group();
        pivot.add(model);
        model.position.y = .5;
        assets[name] = pivot;
      } else assets[name] = model;
    } catch (error) {
      console.warn('Using fallback for', code, error);
    }
  }));
  return assets;
}
