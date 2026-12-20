import * as THREE from 'three';

const urls = import.meta.glob('./assets/regions/*', { eager: true, query: '?url', import: 'default' });
const loader = new THREE.TextureLoader();
export function regionTexture(code) {
  const normal = code.startsWith('WA');
  const path = './assets/regions/' + code + (normal ? '.png' : '.webp');
  const map = loader.load(urls[path]);
  map.name = code;
  if (!normal) map.colorSpace = THREE.SRGBColorSpace;
  if (!code.startsWith('FR')) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = normal ? 1 : 4;
  return map;
}
