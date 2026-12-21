import * as T from 'three';
import { createNature } from './county-nature.js';
import { createSites } from './county-sites.js';
import { createRoads } from './county-roads.js';
import { createGround } from './county-ground.js';
import { streamTiles } from './county-stream.mjs';
export function createCounty(scene, { story = false, attach, trees = [] } = {}) {
  const ground = createGround(scene),
    nature = createNature(scene);
  for (const [key, count] of trees) nature.hits.set(key, count);
  const sites = createSites({ story });
  const parts = [ground, createRoads(), sites, nature];
  const stream = streamTiles(
    (bounds, detail) => {
      const group = new T.Group();
      if (!detail && attach) attach(group);
      for (const part of detail === 2 ? [ground] : parts) part.build(group, bounds, detail);
      scene.add(group);
      return group;
    },
    (group) => {
      group.removeFromParent();
      group.traverse((object) => {
        if (object.isInstancedMesh) object.dispose();
        if (object.geometry && !object.geometry.userData.shared) object.geometry.dispose();
      });
    }
  );

  return { stream, ground, nature, sites, parts };
}
