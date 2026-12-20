import { precinct, addPrecinct, insidePrecinct } from './police.js';
import { hospital } from './sites.js';
import { stations, streetTop } from './metro.js';
import * as THREE from 'three';
import { loadResidences } from './residences.js';
import { block17 } from './apartment.js';
import { city, surface } from './landscape.js';

export async function addCity(scene, context) {
  const { box, batchFurniture, solidBounds, mapBuildings, placeLoot, furnitureWood } = context;
  const district = new THREE.Group();
  district.name = 'North City';
  scene.add(district);
  const homes = await loadResidences(district, context);
  const streets = new THREE.Group();
  district.add(streets);
  // Street slabs share materials but have different sizes. Project in metres
  // after batching so intersections and pavements keep a consistent scale.
  function paving(code, metres) {
    const map = new THREE.TextureLoader().load('./catalog/world/' + code + '.webp');
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    map.repeat.setScalar(1 / metres);
    const material = new THREE.MeshStandardMaterial({ map, roughness: .96 });
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        vec2 pavingUV = abs(normal.y) > .5 ? position.xz : vec2(position.x + position.z, position.y);
        vMapUv = (mapTransform * vec3(pavingUV, 1.)).xy;`);
    };
    return material;
  }
  const asphalt = paving('RD09', 5);
  const concrete = paving('RD12', 4);
  addPrecinct(district, context, concrete);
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
    placeLoot(supplies[index], x, z - 2, 1.05);
    mapBuildings.push({ x, z, width: 16, depth: 12, enterable: true, code: 'ST' + (index + 1) });
  }
  // Frontages include roof and doorway cutouts. Keep each tied to its floor plan.
  const plans = {
    0: 6, 3: 8, 4: 5, 5: 4, 6: 2, 7: 1, 8: 7, 9: 6, 11: 7, 12: 4, 13: 2,
    14: 8, 15: 5, 22: 5, 23: 4, 27: 8, 47: 3, 51: 3, 52: 7, 56: 5, 59: 2,
  };
  // Low-rise edges, apartment avenues around transit, retail at intersections.
  // Negative cells reserve the hospital, stations and North 17.
  const blocks = [
    [ 0, 'ST5', 51,  3,  4,  5,  6,  7,  8,  9],
    [47,    -1, 12, 13, 14, 15, 23, 'ST6', 51, 11],
    [ 3,    15, 22, 23, 'ST5', 56, 12, 27,  4, 13],
    [59,     5,  4, 12, -1, -1, 15, 22, 'ST6', 47],
    [ 7,    47, 'ST5', 23, 56,  5,  4, 51, -1,  8],
    [11,    51, 52,  6, -1, 'ST6', 56,  3,  7, 59],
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
    // Kerbs, stop lines and paired zebra crossings frame the asphalt grid.
    for (const side of [-1, 1]) {
      slab(x + side * 11.9, .094, z, .2, .07, 23.8, concrete);
      slab(x, .094, z + side * 11.9, 23.8, .07, .2, concrete);
    }
    slab(x + 14, .032, z + 8, 3.6, .012, .24, paint);
    slab(x + 8, .032, z + 18, .24, .012, 3.6, paint);
    for (let i = -3; i <= 3; i++) slab(x + 10, .033, z + 16 + i, 2.2, .012, .55, paint);
    for (let i = -9; i <= 9; i += 6) {
      slab(x + i, .032, z + 16, 3, .012, .14, paint);
      slab(x + 16, .032, z + i, .14, .012, 3, paint);
    }
    for (let i = -3; i <= 3; i++) slab(x + 16 + i, .033, z + 10, .55, .012, 2.2, paint);
    // Keep the through lanes clear while breaking up the pavement.
    if ((row + col) % 3 === 0 && !station) {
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
    if (x === precinct.x && z === precinct.z) continue;
    const frontage = blocks[row][col];
    if (typeof frontage === 'string') shop(x, z, frontage === 'ST5' ? 4 : 5);
    else homes.add(x, z, plans[frontage], frontage);
  }
  batchFurniture(streets);
  for (const part of streets.children) {
    part.castShadow = part.material === concrete || part.material === metal || part.material === glass;
  }

  const cityFloorAt = (x, z, y) => insidePrecinct(x, z) ? .12 : homes.floorAt(x, z, y);
  return { district, cityStart: homes.showcase, cityDoors: homes.doors, cityFloorAt, updateBlocks: homes.finish() };
}
