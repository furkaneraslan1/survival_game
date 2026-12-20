import { account } from './profile.mjs';
export const defaults = [[0, 1], [1, 2], [2, 0]];
const key = 'son-nobet.shelters.v1';

export function readShelters() {
  if (account) return defaults;
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  return defaults.map((row, i) => row.map((fallback, j) => {
    const value = saved?.[i]?.[j];
    return [0, 1, 2].includes(value) ? value : fallback;
  }));
}

export function saveShelters(plans) {
  localStorage.setItem(key, JSON.stringify(plans));
}
