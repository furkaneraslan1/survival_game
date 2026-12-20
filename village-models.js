import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { streamModel } from './streaming.js';
import kitUrl from './assets/hamlets/shared.glb?url';
const skins = import.meta.glob('./assets/hamlets/*.glb', { eager: true, query: '?url', import: 'default' });

const textureUrls = import.meta.glob([
  './unity/Assets/SurfaceTextures/{brown_planks_07,clay_roof_tiles,mossy_stone_wall,damaged_plaster}-*.jpg',
  './assets/apartment/*.webp',
],
  { eager: true, query: '?url', import: 'default' });

export async function loadVillageModels() {
  const loader = new GLTFLoader();
  const { scene } = await loader.loadAsync(kitUrl);
  return new Map(scene.children.map(part => [part.name, part]));
}

export function streamExterior(style, x, z, shell, roof, build) {
  streamModel(skins['./assets/hamlets/' + style + '.glb'], x, z, 120, scene => {
    const parts = new Map(scene.children.map(part => [part.name, part]));
    const skin = new THREE.Group();
    shell.add(skin);
    build((name, parent, ...args) => villagePart(parts, name, parent === shell ? skin : parent, ...args));
    batchVillageParts(skin);
    batchVillageParts(roof);
    return () => {
      for (const group of [skin, roof]) {
        for (const child of group.children) child.geometry.dispose();
        group.clear();
      }
      shell.remove(skin);
    };
  });
}

export function villagePart(models, name, parent, x, y, z, rotation = 0, sx = 1, sy = 1, sz = 1) {
  const part = models.get(name).clone(true);
  part.position.set(x, y, z);
  part.rotation.y = rotation;
  part.scale.set(sx, sy, sz);
  part.traverse(mesh => {
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  parent.add(part);
  return part;
}

export function batchVillageParts(group) {
  const batches = new Map();
  group.updateMatrixWorld(true);
  const worldToGroup = group.matrixWorld.clone().invert();
  group.traverse(mesh => {
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry.clone().applyMatrix4(worldToGroup.clone().multiply(mesh.matrixWorld));
    const key = [mesh.material.uuid, Boolean(geometry.index), ...Object.keys(geometry.attributes).sort()].join(':');
    if (!batches.has(key)) batches.set(key, { material: mesh.material, geometries: [] });
    batches.get(key).geometries.push(geometry);
  });
  group.clear();
  for (const { material, geometries } of batches.values()) {
    const geometry = geometries.length === 1 ? geometries[0] : mergeGeometries(geometries);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    if (geometries.length > 1) geometries.forEach(source => source.dispose());
  }
}

export function makeVillageModel(models, name, width, rotation) {
  const template = models.get(name);
  if (!template) return;
  const mesh = template.clone(true);
  mesh.rotation.y = rotation;
  mesh.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(mesh);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = width / Math.max(size.x, size.z);
  mesh.scale.multiplyScalar(scale);
  mesh.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  mesh.traverse(part => {
    if (part.isMesh) {
      part.castShadow = true;
      part.receiveShadow = true;
    }
  });
  const group = new THREE.Group();
  group.name = name;
  group.add(mesh);
  return group;
}

export async function loadVillageTextures() {
  const loader = new THREE.TextureLoader();
  return new Map((await Promise.all(Object.entries(textureUrls).map(async ([key, url]) => {
    try {
      return [key.split('/').at(-1).split('.')[0], await loader.loadAsync(url)];
    } catch (error) {
      console.warn('Village texture unavailable', error);
      return null;
    }
  }))).filter(Boolean));
}

export function villageSurface(textures, id, repeat, fallback) {
  const source = textures.get(id + '-diff');
  if (!source) return fallback();
  const map = source.clone();
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = textures.get(id + '-nor_gl')?.clone();
  for (const texture of [map, normalMap]) {
    if (!texture) continue;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat, repeat);
    texture.anisotropy = 4;
    texture.needsUpdate = true;
  }
  return new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(.62, .62), roughness: .95 });
}
