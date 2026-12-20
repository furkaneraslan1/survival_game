import { hospital } from './sites.js';
import { stations, streetTop } from './metro.js';
import * as THREE from 'three';
import { loadResidences } from './residences.js';
import { block17 } from './apartment.js';
import { city, surface } from './landscape.js';

export async function addCity(scene, context) {
  const { box, batchFurniture, solidBounds, mapBuildings, placeChest, placeLoot, furnitureWood } = context;
  const district = new THREE.Group();
  district.name = 'North City';
  scene.add(district);
  const homes = await loadResidences(district, context);
  const streets = new THREE.Group();
  district.add(streets);
  const asphalt = surface('#444549', 'grain', 85);
  const concrete = surface('#98958b', 'grain', 8);
  const paint = surface('#c8c2a7');
  const metal = surface('#383f40');
  const glass = new THREE.MeshStandardMaterial({ color: 0x273639, roughness: .34 });
  const red = surface('#953f32');
  const green = surface('#376e61');
  const slab = (x, y, z, w, h, d, material) => box(w, h, d, material, x, y, z, streets);
  // Asphalt and concrete must both leave the same opening above the first flight.
  function streetSurface(x, z, width, depth, y, material, station) {
    if (!station) return slab(x, y, z, width, .16, depth, material);
    const sideWidth = width / 2 - 1.7;
    for (const side of [-1, 1]) {
      slab(x + side * (1.7 + sideWidth / 2), y, z, sideWidth, .16, depth, material);
    }
    const north = depth / 2 - 2, south = depth / 2 - streetTop;
    slab(x, y, z - 2 - north / 2, 3.4, .16, north, material);
    slab(x, y, z + streetTop + south / 2, 3.4, .16, south, material);
  }
  const pavementWidth = city.halfWidth * 2 + 9;
  let cursor = city.z - city.halfDepth - 4.5;
  for (const stop of [...stations].sort((a, b) => a.z - b.z)) {
    const end = stop.z - 12;
    slab(0, -.06, (cursor + end) / 2, pavementWidth, .16, end - cursor, asphalt);
    for (const side of [-1, 1]) {
      const width = pavementWidth / 2 - side * stop.x - 12;
      slab(stop.x + side * (12 + width / 2), -.06, stop.z, width, .16, 24, asphalt);
    }
    streetSurface(stop.x, stop.z, 24, 24, -.06, asphalt, true);
    cursor = stop.z + 12;
  }
  const end = city.z + city.halfDepth + 4.5;
  slab(0, -.06, (cursor + end) / 2, pavementWidth, .16, end - cursor, asphalt);
  const supplies = ['medkit', 'axe', 'food', 'largePack', 'knife', 'bandage'];
  const rations = ['water', 'apple', 'milk', 'bread', 'soda', 'chocolate'];
  function shop(x, z, index) {
    const accent = index % 2 ? red : green;
    const wall = (dx, dz, w, d, material) => {
      slab(x + dx, 1.88, z + dz, w, 3.6, d, material);
      solidBounds(x + dx, 1.88, z + dz, w, 3.6, d);
    };
    wall(0, -6, 16, .3, concrete);
    for (const side of [-1, 1]) {
      wall(side * 7.9, 0, .3, 12, concrete);
      wall(side * 4.75, 6, 6.5, .25, glass);
      slab(x + side * 4.75, .48, z + 6, 6.5, .8, .4, metal);
      for (let i = 0; i < 4; i++) slab(x + side * (1.5 + i * 2.1), 1.9, z + 6, .12, 3.6, .35, metal);
      for (let i = 0; i < 4; i++) slab(x + side * 6.7, .5 + i * .6, z, 1.4, .1, 8, furnitureWood);
      solidBounds(x + side * 6.7, 1.2, z, 1.4, 2.4, 8);
    }
    slab(x, 3.8, z, 16.6, .28, 12.7, metal);
    slab(x, 3.3, z + 6.5, 16.6, .85, 1.65, accent);
    const signZ = z + 7.35;
    if (index === 0 || index === 5) {
      slab(x, 3.3, signZ, .66, .18, .05, paint);
      slab(x, 3.3, signZ, .18, .66, .05, paint);
    } else {
      for (const offset of [-1, 0, 1]) slab(x + offset, 3.3, signZ, .42, .42, .05, paint).rotation.z = Math.PI / 4;
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        slab(x + side * 4.7, 1.15 + j * .63, z + 6.25, 5.7, .23, .1, furnitureWood).rotation.z =
          side * (j % 2 ? -.09 : .15);
      }
    }
    slab(x, .56, z - 2, 5, .96, 1, furnitureWood);
    solidBounds(x, .56, z - 2, 5, .96, 1);
    placeLoot(rations[index], x + 1.2, z - 2, 1.05);
    if (index % 2 === 0) placeChest(x - 3.9, z - 4.8, .09, [supplies[index], 'water']);
    else placeLoot(supplies[index], x, z - 2, 1.05);
    mapBuildings.push({ x, z, width: 16, depth: 12, enterable: true });
  }
  // Mix boarding houses and duplexes downtown, smaller lots along the outskirts.
  const blocks = [
    [6, 0, 3, 8, 5, 4, 2, 1, 7, 6],
    [1, 7, 4, 2, 8, 5, 3, 0, 6, 2],
    [3, 8, 5, 4, 0, 2, 4, 8, 1, 7],
    [7, 2, 1, 5, 3, 4, 8, 5, 0, 3],
    [6, 1, 0, 8, 4, 2, 5, 3, 7, 1],
    [2, 3, 7, 1, 0, 0, 5, 8, 6, 2],
  ];
  const columns = city.halfWidth * 2 / city.block;
  const rows = city.halfDepth * 2 / city.block;
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    const x = (col + .5) * city.block - city.halfWidth;
    const z = city.z + (row + .5) * city.block - city.halfDepth;
    const station = stations.some(stop => stop.x === x && stop.z === z);
    streetSurface(x, z, 24, 24, 0, concrete, station);
    for (const sign of [-1, 1]) {
      const px = x + sign * 11, pz = z + sign * 11;
      slab(px, 2.8, pz, .15, 5.6, .15, metal);
      slab(px + sign * .75, 5.6, pz, 1.7, .18, .42, metal);
      slab(px + sign * 1.2, 5.48, pz, .8, .08, .36, paint);
      solidBounds(px, 2.8, pz, .18, 5.6, .18);
    }
    for (let i = -9; i <= 9; i += 6) {
      slab(x + i, .032, z + 16, 3, .012, .14, paint);
      slab(x + 16, .032, z + i, .14, .012, 3, paint);
    }
    for (let i = -3; i <= 3; i++) slab(x + 16 + i, .033, z + 10, .55, .012, 2.2, paint);
    // Keep the through lanes clear while breaking up the pavement.
    if ((row + col) % 3 === 0) {
      slab(x - 5, .55, z + 10.6, 4, .94, .7, concrete);
      solidBounds(x - 5, .55, z + 10.6, 4, .94, .7);
      for (let j = -2; j <= 2; j++) {
        slab(x - 5 + j * .72, .55, z + 10.96, .32, .84, .03, red).rotation.z = -.32;
      }
    } else {
      slab(x - 10.4, .73, z - 4, 1.25, 1.3, 2.45, green);
      slab(x - 10.4, 1.42, z - 4, 1.34, .13, 2.57, metal);
      solidBounds(x - 10.4, .76, z - 4, 1.34, 1.45, 2.57);
    }
    for (let i = 1; i <= 12; i++) {
      const seed = (row * columns + col + 1) * i;
      slab(x + 10.6 + Math.cos(seed), .091, z + Math.sin(seed * 3) * 9,
        .19, .014, .28, i % 3 ? paint : metal).rotation.y = seed;
    }
    if (station || (x === hospital.x && z === hospital.z)) continue;
    if (x === block17.x && z === block17.z) continue;
    if (col === [1, 7, 4, 8, 2, 5][row]) {
      shop(x, z, row);
      continue;
    }
    if (col === [2, 8, 5, 1, 4, 7][row]) {
      const side = row % 2 ? -1 : 1;
      context.house({ homeId: 51 + row, x, z, side, lane: x - side * 14, district: true,
        layout: ['workshop', 'cottage', 'farmhouse'][row % 3], loot: [row % 2 ? 'axe' : 'bandage'] });
      continue;
    }
    const design = blocks[row][col];
    homes.add(x, z, design, row * columns + col);
  }
  batchFurniture(streets);
  for (const part of streets.children) {
    part.castShadow = part.material === concrete || part.material === metal || part.material === glass;
  }

  return { district, cityStart: homes.showcase, cityDoors: homes.doors, cityFloorAt: homes.floorAt, updateBlocks: homes.finish() };
}
