import { fieldTools } from './supplies.js';
import { pageSize } from './inventory.mjs';

export const items = {
  ...Object.fromEntries(Object.entries(fieldTools).map(([id, tool]) => [id, { type: tool.axe ? 'axeType' : 'melee' }])),
  knife: { type: 'melee' },
  bat: { type: 'melee' },
  crowbar: { type: 'melee' },
  axe: { type: 'axeType' },
  bandage: { type: 'healing', heal: 20 },
  medkit: { type: 'medkitHeal', heal: 45 },
  food: { type: 'foodHeal', heal: 10, hunger: 45 },
  water: { type: 'waterEffect', thirst: 60 },
  apple: { type: 'appleEffect', hunger: 15, thirst: 12 },
  milk: { type: 'milkEffect', hunger: 12, thirst: 35 },
  chocolate: { type: 'chocolateEffect', hunger: 25, stamina: 20 },
  bread: { type: 'breadEffect', hunger: 40 },
  soda: { type: 'sodaEffect', thirst: 30, stamina: 15 },
  salvage: { type: 'salvageWood', wood: 2 },
  smallPack: { capacity: pageSize * 2 },
  largePack: { capacity: pageSize * 3 },
};

const itemImages = import.meta.glob('./assets/items/*.webp', { eager: true, query: '?url', import: 'default' });
export function itemImage(type) {
  const image = document.createElement('img');
  image.className = 'item-image';
  image.src = fieldTools[type] ? './catalog/world/' + type + '.webp' : itemImages['./assets/items/' + type + '.webp'];
  image.alt = '';
  image.draggable = false;
  return image;
}
