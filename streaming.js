import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const packs = new Map();

// Gameplay owns doors, collision and loot. A streamed pack owns only its visuals.
// Multiple nearby sites share one request, decoded scene and set of GPU resources.
export function streamModel(url, x, z, radius, mount, width = 0, depth = 0) {
  if (!packs.has(url)) packs.set(url, { sites: [], retry: 0 });
  packs.get(url).sites.push({ x, z, radius, width, depth, mount });
}

function dispose(scene) {
  const resources = new Set();
  scene.traverse(node => {
    if (!node.isMesh) return;
    resources.add(node.geometry);
    for (const material of [node.material].flat()) {
      resources.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
    }
  });
  for (const resource of resources) resource.dispose();
}

function reconcile(pack) {
  let used = false;
  for (const site of pack.sites) {
    if (site.wanted) {
      used = true;
      if (!site.remove) site.remove = site.mount(pack.scene);
    } else if (site.remove) {
      site.remove();
      site.remove = null;
    }
  }
  if (!used) {
    dispose(pack.scene);
    pack.scene = null;
  }
}

const pending = [];
let lastX = Infinity, lastZ = Infinity, retryAt = Infinity;
export function updateModels(position, all = false) {
  const now = performance.now();
  if (!all && now < retryAt && (position.x - lastX) ** 2 + (position.z - lastZ) ** 2 < 16) return;
  lastX = position.x;
  lastZ = position.z;
  retryAt = Infinity;
  pending.length = 0;
  for (const [url, pack] of packs) {
    for (const site of pack.sites) {
      const dx = Math.max(0, Math.abs(position.x - site.x) - site.width);
      const dz = Math.max(0, Math.abs(position.z - site.z) - site.depth);
      site.wanted = all || dx * dx + dz * dz < (site.radius + (site.wanted ? 32 : 0)) ** 2;
    }
    if (pack.scene) reconcile(pack);
    else if (!pack.loading && pack.sites.some(site => site.wanted)) {
      if (now < pack.retry) {
        retryAt = Math.min(retryAt, pack.retry);
        continue;
      }
      pack.loading = loader.loadAsync(url).then(({ scene }) => {
        pack.scene = scene;
        // The player can leave before the network response arrives.
        reconcile(pack);
      }).catch(error => {
        console.error('Could not load region', url, error);
        pack.retry = performance.now() + 8000;
        retryAt = Math.min(retryAt, pack.retry);
        if (all) throw error;
      }).finally(() => { pack.loading = null; });
    }
    if (pack.loading) pending.push(pack.loading);
  }
  return Promise.all(pending);
}
