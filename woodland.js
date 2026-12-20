import { forests } from './terrain-regions.mjs';
import { regionTexture } from './region-textures.js';
import { fitModel, selectedUrl } from './selected-models.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import groveUrl from './assets/blackwood.glb?url';
import crownsUrl from './assets/blackwood-far.webp?url';

// Dimensions in metres, measured from the five exported EZ-Tree meshes.
const heights = [12, 16, 10, 11, 13, 12, 10, ...forests.map(f => f.height)];
export const trunkRadii = [.29, .31, .23, .16, .29, .25, .32, ...forests.map(f => f.radius)];

export const firstRegionalTree = heights.length - forests.length;

function regionalTree({ code, height, radius, spread }) {
  const root = new THREE.Group();
  root.name = code;
  const bark = regionTexture(code.replace('FR', 'bark'));
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * .2, radius, height * .83, 8).translate(0, height * .415, 0),
    new THREE.MeshStandardMaterial({ map: bark, bumpMap: bark, bumpScale: .035 }));
  const map = regionTexture(code);
  const card = new THREE.PlaneGeometry(height * spread, height).translate(0, height / 2, 0);
  const canopy = new THREE.Mesh(
    mergeGeometries([card, card.clone().rotateY(Math.PI / 3), card.clone().rotateY(-Math.PI / 3)]),
    new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: .38 }));
  for (const mesh of [trunk, canopy]) {
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
  root.updateMatrixWorld(true);
  // Keep the trunk visible when switching to a single camera-facing card.
  const far = new THREE.Mesh(card, new THREE.MeshBasicMaterial({
    map, alphaTest: .28, name: code,
  }));
  return { root, parts: [trunk, canopy], far };
}

export async function loadGrove() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [{ scene }, map, pine, oak] = await Promise.all([
    loader.loadAsync(groveUrl), new THREE.TextureLoader().loadAsync(crownsUrl),
    loader.loadAsync(selectedUrl('D1')), loader.loadAsync(selectedUrl('D5')),
  ]);
  map.colorSpace = THREE.SRGBColorSpace;
  const distant = new THREE.MeshBasicMaterial({ map, alphaTest: .21, name: 'grove' });
  return heights.slice(0, firstRegionalTree).map((height, i) => {
    const root = i < 5 ? scene.getObjectByName('Tree' + i)
      : fitModel(i === 5 ? pine.scene : oak.scene, i === 5 ? height : height / .87);
    root.updateMatrixWorld(true);
    const parts = [];
    root.traverse(node => {
      if (!node.isMesh) return;
      node.castShadow = node.receiveShadow = true;
      if (node.material.map) node.material.map.anisotropy = 4;
      if (node.material.alphaTest) node.material.shadowSide = THREE.DoubleSide;
      parts.push(node);
    });
    // A single camera-facing silhouette baked from the same model at long range.
    const width = height * 1.16;
    const plane = new THREE.PlaneGeometry(width, width).translate(0, width / 2, 0);
    const uv = plane.attributes.uv;
    // The two new species reuse the closest pine and oak in the five-column atlas.
    const column = [0, 1, 2, 3, 4, 0, 2][i];
    for (let j = 0; j < uv.count; j++) uv.setX(j, (column + .01 + .98 * uv.getX(j)) / 5);
    return { root, parts, far: new THREE.Mesh(plane, distant) };
  }).concat(forests.map(regionalTree));
}

// Reuse the ash cutout for low plants rather than loading another atlas.
export function groundCover(templates, grass) {
  const material = templates[4].parts.find(part => part.material.alphaTest).material.clone();
  material.color.set(grass ? 0xa3b377 : 0x809362);
  const leaves = [];
  const count = grass ? 5 : 11;
  for (let i = 0; i < count; i++) {
    const h = grass ? .55 : 1.45 + .28 * Math.sin(i * 4);
    const leaf = new THREE.PlaneGeometry(h * .78, h);
    // gltfpack stores quantized UVs with a compensating texture transform.
    const uv = leaf.attributes.uv;
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(j, uv.getX(j) / material.map.repeat.x, uv.getY(j) / material.map.repeat.y);
    }
    leaf.translate(0, h * .45, 0);
    leaf.rotateX(.35 + (i % 4) * .23);
    leaf.rotateY(i * 2.4);
    leaves.push(leaf);
  }
  return { geometry: mergeGeometries(leaves), material };
}

export function nearbyGrove(scene, templates, trees, treesNear) {
  const meshes = [];
  const groups = templates.map(({ parts, far }, i) => {
    const capacity = trees.reduce((n, tree) => n + Number(tree.species === i), 0);
    function batch(source) {
      const mesh = new THREE.InstancedMesh(source.geometry, source.material, capacity);
      mesh.count = 0;
      mesh.castShadow = mesh.receiveShadow = source !== far;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      meshes.push(mesh);
      scene.add(mesh);
      return mesh;
    }
    return { near: parts.map(batch), far: batch(far) };
  });
  // Reuse the collision grid. A 40 m buffer covers movement between queries.
  const center = new THREE.Vector3(Infinity, 0, 0);
  let nearby = [];
  const previous = new THREE.Vector3(Infinity, 0, 0);
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const bounds = new THREE.Sphere();
  let aspect = 0;
  return (position, force = false, camera, frustum) => {
    if (!force && previous.distanceToSquared(position) < 9 && camera &&
        aspect === camera.aspect && rotation.angleTo(camera.quaternion) < .09) return;
    if (camera) {
      rotation.copy(camera.quaternion);
      aspect = camera.aspect;
    }
    previous.copy(position);
    for (const mesh of meshes) mesh.count = 0;
    if (center.distanceToSquared(position) >= 40 ** 2) {
      nearby = treesNear(position.x, position.z, 250);
      center.copy(position);
    }
    for (const tree of nearby) {
      const { x, y, z, species, size, shade } = tree;
      const dx = position.x - x, dz = position.z - z;
      const distanceSq = dx * dx + dz * dz;
      if (tree.hits >= 3 || distanceSq > 210 ** 2) continue;
      const distant = distanceSq > 27 ** 2;
      if (frustum && distanceSq > 16 ** 2) {
        bounds.center.set(x, y + heights[species] * .5 * size, z);
        bounds.radius = 9 * size + 3 + .1 * Math.sqrt(distanceSq);
        if (!frustum.intersectsSphere(bounds)) continue;
      }
      const { near, far } = groups[species];
      if (distant) {
        matrix.makeRotationY(Math.atan2(dx, dz)).scale(tree.scale).setPosition(x, y - .16, z);
        far.setColorAt(far.count, shade);
        far.setMatrixAt(far.count++, matrix);
      } else {
        for (let j = 0; j < near.length; j++) {
          const mesh = near[j];
          mesh.setColorAt(mesh.count, shade);
          mesh.setMatrixAt(mesh.count++, matrix.multiplyMatrices(tree.original, templates[species].parts[j].matrixWorld));
        }
      }
    }
    for (const mesh of meshes) {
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
