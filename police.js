import { districtLayout } from './generation.mjs';
import { stationModel } from './station-studies.js';

export const precinct = { ...districtLayout.police, width: 16, depth: 10.4, police: true, enterable: true, code: 'PD13' };
export const precinctFloor = .24;

export function insidePrecinct(x, z) {
  return Math.abs(x - precinct.x) < precinct.width / 2 && Math.abs(z - precinct.z) < precinct.depth / 2;
}

export function addPrecinct(parent, { solidBounds, mapBuildings, placeChest }) {
  const { x, z } = precinct;
  mapBuildings.push(precinct);
  const shell = stationModel(precinct.code);
  shell.position.set(x, precinctFloor - .31, z);
  parent.add(shell);
  const block = (dx, dz, w, d, h = 3.25, base = 0) =>
    solidBounds(x + dx, precinctFloor + base + h / 2, z + dz, w, h, d);
  for (const side of [-1, 1]) {
    block(side * 7.84, 0, .32, 10);
    block(side * 4.59, 5, 6.82, .32);
    block(side * 1.19, 5.15, .115, .22);
    block(side * 5, 9, 3.41, .56, .86, -.24);
    block(side * 5.79, -4.43, 1.35, .61, 1.9);
  }
  block(0, -5, 16, .35);
  block(0, 0, 16.64, 10.6, .24, 3.25);
  block(0, 5.68, 16.5, 1.45, 1.2, 2.63);
  block(5, 5.58, 5.6, .13);
  block(-1, 1.18, 5, .86, 1.24);
  block(5.26, -.84, 4.86, .09);
  block(-5.3, -2, 3.2, .65, 2.09);
  block(5, -3.42, 3.16, 1.05, 1.72);
  placeChest(x - 6.96, z + .35, precinctFloor, ['KN01', 'bandage'], Math.PI / 2);
  placeChest(x + 6.95, z - 2.16, precinctFloor, ['AX01', 'water'], -Math.PI / 2);
  return position => {
    shell.visible = Math.abs(position.x - x) < 165 && Math.abs(position.z - z) < 165;
  };
}
