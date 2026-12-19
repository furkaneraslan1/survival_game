import { Scene } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

export function exportVillage(objects) {
  const world = new Scene();
  world.name = 'Son Nobet - Village';
  for (const object of objects) {
    if (object.isLight || (object.isInstancedMesh && object.count === 0)) continue;
    const copy = object.clone();
    copy.visible = true;
    world.add(copy);
  }
  return new GLTFExporter().parseAsync(world, { binary: true, maxTextureSize: 512 });
}
