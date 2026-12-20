const en = {
  storage: 'Storage chest', lootChest: 'Supply chest', chestContents: 'Chest',
  storageFull: 'Chest full', emptyFirst: 'Empty the chest first', storeItem: '← Store',
  takeItem: 'Take →', wearItem: 'Wear →', stored: 'Stored · {value}', withdrawn: 'Taken · {value}',
  storageHelp: 'Click an item to transfer it · E to close',
  metroWait: 'Loading platform', metroRide: 'Travel to {value}',
  platformExit: 'Exit', waterfall: 'Waterfall', hospitalLabel: 'Hospital', metroLabel: 'Metro', shelterPicker: 'Shelter selection',
  hunger: 'Food', thirst: 'Water', stamina: 'Stamina', rest: 'Exhausted · Rest', slow: 'Movement slowed',
  water: 'Drinking water', apple: 'Apple', bread: 'Bread', milk: 'Milk', soda: 'Soda', chocolate: 'Chocolate',
  waterEffect: '+60 water', appleEffect: '+15 food, +12 water', milkEffect: '+12 food, +35 water',
  breadEffect: '+40 food', chocolateEffect: '+25 food, +20 stamina', sodaEffect: '+30 water, +15 stamina',
  consumed: 'Consumed · {value}',
  title: 'Last Watch', modelLibrary: 'Model library', health: 'Health', score: 'Score', wave: 'Wave', weapon: 'Weapon',
  move: 'Move', sprint: 'Sprint', attack: 'Attack', interact: 'Interact', inventory: 'Inventory', map: 'Map',
  mouse: 'Mouse', leftClick: 'Left click', look: 'Look',
  intro: 'The village has gone quiet. Explore, gather supplies and survive.',
  start: 'Start game', retry: 'Play again', resume: 'Resume game',
  pause: 'Game paused.', death: 'Your watch is over. Score: {value}.',
  bagNone: 'No backpack', empty: 'Empty', held: 'Equipped', useBandage: 'Use bandage',
  bandageUsed: 'Bandage used. Health: {value}.', largerBag: 'You have a larger backpack',
  hasKnife: 'You already have a knife', full: 'Inventory full · Tab',
  openDoor: 'Open door', closeDoor: 'Close door', take: 'Take: {value}',
  bat: 'Baseball bat', crowbar: 'Crowbar', southFarm: 'South farms',
  bunkerLabel: 'Bunker', bunkerWait: 'Loading bunker', enterBunker: 'Enter bunker', leaveBunker: 'Return to surface',
  policeLabel: 'Police station', KN01: 'Survival knife', KN13: 'Machete',
  AX01: 'Tactical hatchet', AX03: 'Hand axe', AX05: 'Logging axe',
  unarmed: 'Unarmed', knife: 'Knife', bandage: 'Bandage', smallPack: 'Small backpack', largePack: 'Large backpack',
  melee: 'Melee', healing: '+20 health', position: 'Your position', enterable: 'Enterable building',
  axe: 'Axe', hasAxe: 'You already have an axe', axeType: 'Melee and woodcutting', wood: 'Wood', construction: 'Your structure',
  build: 'Build', buildReady: 'Left click · Place · R rotate · X cancel',
  buildBlocked: 'Choose a flat, clear spot · R rotate · X cancel',
  unsupportedRoof: 'A roof needs two opposite walls', woodCost: 'Requires {value} wood',
  choosePart: 'Choose a building piece', buildHelp: 'Click to place. R rotates, X cancels. Look down to build closer. Floors over water include posts. Extend floors from the top of stairs. Fit windows into plain walls or openings. Roofs need two opposite walls.',
  window: 'Window', needWindowWall: 'Face a built wall or window opening · X to cancel',
  needDeck: 'Place a floor on the water first · X to cancel',
  stairsBlocked: 'Keep both ends of the stairs clear · R to rotate',
  undoRange: 'Move closer to the last piece to undo', undoRefund: 'Undone · +{value} wood',
  undo: 'Undo', buildKeys: '1–9 Piece · R Rotate · Z Undo · X Exit',
  buildOccupied: 'This position is already occupied', deckReady: 'Click to place a floor on posts',
  jump: 'Jump', stairs: 'Stairs', rail: 'Railing', windowWall: 'Window wall',
  needSupport: 'Build stairs or an adjoining floor first', horde: 'The scream has attracted nearby infected!',
  wall: 'Wall', doorway: 'Wall with door', floor: 'Floor', roof: 'Roof', partCost: '{value} wood',
  treeProgress: 'Left click · Chop tree ({value}/3)',
  woodCollected: '+3 wood', partPlaced: 'Placed: {value}',
  slots: 'Inventory slots', mapLabel: 'Village roads, houses, ruins, market square, bunker and player position', north: 'N',
  minimap: 'Minimap', cellar: 'Cellar', cellarHut: 'Hut with cellar',
  ruin: 'Ruin', market: 'Market square', farm: 'Abandoned farm', adapted: 'Adapted',
  firbank: 'Fir Bank', saltmarsh: 'Salt Marsh', foxden: 'Fox Den', sunvale: 'Sun Vale',
  cedar: 'Cedar Vale', eastwatch: 'Eastwatch', willow: 'Willow Bend', redhill: 'Red Hill',
  ridge: 'Highridge', haven: 'Northhaven', grove: 'Orchard Hill', quarry: 'Stonepit',
  harbor: 'North City', mill: 'Millbrook', woods: 'Blackwood', clearing: 'Building site',
  homeVillage: 'Old Village', pinecross: 'Pinecross', eastgate: 'Eastgate',
  mountQuad: 'Drive Marshstalker', driving: '{value} km/h · W/S Drive/brake · R Reverse · A/D Steer · Slow down and press E to exit',
  bicycle: 'Bicycle', mountBike: 'Ride bicycle', riding: '{value} km/h · W/S Pedal/brake · R Reverse · A/D Steer · Slow down and press E to dismount',
  medkit: 'First aid kit', food: 'Canned food', salvage: 'Salvaged timber',
  medkitHeal: '+45 health', foodHeal: '+45 food, +10 health', salvageWood: '+2 wood', supplyWood: '+{value} wood',
  useSupply: 'Use · {value}', healthRestored: 'Health: {value}.',
};

export function t(key, value) {
  const text = en[key];
  return value === undefined ? text : text.replace('{value}', String(value));
}

export function applyLanguage() {
  document.documentElement.lang = 'en';
  document.title = t('title');
  for (const element of document.querySelectorAll('[data-text]')) element.textContent = t(element.dataset.text);
  for (const element of document.querySelectorAll('[data-label]')) element.setAttribute('aria-label', t(element.dataset.label));
}
