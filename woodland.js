import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import groveUrl from './assets/grove.glb?url';

// One cutout atlas for the five nearby species. Both detail levels share it.
export async function loadGrove() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.loadAsync(groveUrl);
  scene.updateMatrixWorld();
  const species = ['Pine_3', 'Pine_5', 'Tree_4', 'Birch_2', 'DeadTree_4'];
  return [...species, ...species.map(name => name + 'Far')].map(name => {
    const source = scene.getObjectByName(name).getObjectByProperty('isMesh', true);
    return { geometry: source.geometry, matrix: source.matrixWorld.clone(), material: source.material };
  });
}

// Repack the visible rings only after moving four metres or cutting a tree.
export function nearbyGrove(scene, templates, trees) {
  const batches = templates.map(({ geometry, material }, i) => {
    const mesh = new THREE.InstancedMesh(geometry, material, trees.length);
    mesh.count = 0;
    mesh.castShadow = i < 5;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  });
  const previous = new THREE.Vector3(Infinity, 0, 0);
  const matrix = new THREE.Matrix4();
  return (position, force = false) => {
    if (!force && previous.distanceToSquared(position) < 16) return;
    previous.copy(position);
    for (const mesh of batches) mesh.count = 0;
    for (const tree of trees) {
      const distanceSq = (position.x - tree.x) ** 2 + (position.z - tree.z) ** 2;
      if (tree.hits >= 3 || distanceSq > 210 ** 2) continue;
      const index = tree.species + (distanceSq > 48 ** 2 ? 5 : 0);
      const mesh = batches[index];
      mesh.setColorAt(mesh.count, tree.shade);
      mesh.setMatrixAt(mesh.count++, matrix.multiplyMatrices(tree.original, templates[index].matrix));
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.computeBoundingSphere();
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }
  };
}
