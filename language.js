const tr = {
  storage: 'Depo sandığı', lootChest: 'Ganimet sandığı', chestContents: 'Sandık',
  storageFull: 'Sandık dolu', emptyFirst: 'Önce sandığı boşalt', storeItem: '← Koy',
  takeItem: 'Al →', wearItem: 'Tak →', stored: 'Sandığa koydun · {value}', withdrawn: 'Aldın · {value}',
  storageHelp: 'Aktarmak için eşyaya tıkla · E ile kapat',
  metroWait: 'Peron yükleniyor', metroRide: '{value} durağına git',
  platformExit: 'Çıkış', waterfall: 'Şelale', hospitalLabel: 'Hastane', metroLabel: 'Metro', shelterPicker: 'Barınak seçimi',
  hunger: 'Tokluk', thirst: 'Su', stamina: 'Dayanıklılık', rest: 'Yorgunsun · Dinlen', slow: 'Hareket yavaşladı',
  water: 'İçme suyu', apple: 'Elma', bread: 'Ekmek', milk: 'Süt', soda: 'Gazoz', chocolate: 'Çikolata',
  waterEffect: '+60 su', appleEffect: '+15 tokluk, +12 su', milkEffect: '+12 tokluk, +35 su',
  breadEffect: '+40 tokluk', chocolateEffect: '+25 tokluk, +20 dayanıklılık', sodaEffect: '+30 su, +15 dayanıklılık',
  consumed: 'Tüketildi · {value}',
  title: 'Son Nöbet', modelLibrary: 'Model arşivi', health: 'Can', score: 'Skor', wave: 'Dalga', weapon: 'Silah',
  move: 'Hareket', sprint: 'Koş', attack: 'Saldır', interact: 'Etkileşim', inventory: 'Envanter', map: 'Harita',
  mouse: 'Fare', leftClick: 'Sol tık', look: 'Bakış',
  intro: 'Köy sessizliğe gömüldü. Etrafı keşfet, malzeme topla ve hayatta kal.',
  start: 'Oyuna başla', retry: 'Tekrar oyna', resume: 'Oyuna dön',
  pause: 'Oyun duraklatıldı.', death: 'Nöbet sona erdi. Skorun: {value}.',
  bagNone: 'Çanta yok', empty: 'Boş', held: 'Elde', useBandage: 'Bandajı kullan',
  bandageUsed: 'Bandaj kullanıldı. Can: {value}.', largerBag: 'Daha büyük bir çantan var',
  hasKnife: 'Zaten bir bıçağın var', full: 'Envanter dolu · Tab',
  openDoor: 'Kapıyı aç', closeDoor: 'Kapıyı kapat', take: 'Al: {value}',
  bat: 'Beyzbol sopası', crowbar: 'Levye', southFarm: 'Güney çiftlikleri',
  bunkerLabel: 'Sığınak', bunkerWait: 'Sığınak yükleniyor', enterBunker: 'Sığınağa gir', leaveBunker: 'Yüzeye çık',
  policeLabel: 'Karakol', KN01: 'Hayatta kalma bıçağı', KN13: 'Pala',
  AX01: 'Taktik balta', AX03: 'El baltası', AX05: 'Oduncu baltası',
  unarmed: 'Silahsız', knife: 'Bıçak', bandage: 'Bandaj', smallPack: 'Küçük çanta', largePack: 'Büyük çanta',
  melee: 'Yakın dövüş', healing: '+20 can', position: 'Konumun', enterable: 'Girilebilir bina',
  axe: 'Balta', hasAxe: 'Zaten bir baltan var', axeType: 'Yakın dövüş ve ağaç kesme', wood: 'Odun', construction: 'Yaptığın yapı',
  build: 'İnşa et', buildReady: 'Sol tık · Yerleştir · R döndür · X iptal',
  buildBlocked: 'Düz ve boş bir yer seç · R döndür · X iptal',
  unsupportedRoof: 'Çatı için karşılıklı iki duvar gerekir', woodCost: '{value} odun gerekir',
  choosePart: 'Yapı parçası seç', buildHelp: 'Sol tıkla yerleştir. R döndürür, X iptal eder. Yakına koymak için aşağı bak. Suda zemin ayaklıdır. Merdivenin tepesinden ileriye zemin uzat. Pencereyi duvara veya pencere boşluğuna tak. Çatı için karşılıklı iki duvar kur.',
  window: 'Pencere', needWindowWall: 'Kurduğun düz duvara veya pencere boşluğuna bak · X iptal',
  needDeck: 'Önce suya zemin yerleştir · X iptal',
  stairsBlocked: 'Merdiven giriş ve çıkışını açık bırak · R döndür',
  undoRange: 'Geri almak için son parçaya yaklaş', undoRefund: 'Geri alındı · +{value} odun',
  undo: 'Geri al', buildKeys: '1–9 Parça · R Döndür · Z Geri al · X Çık',
  buildOccupied: 'Bu konumda zaten bir parça var', deckReady: 'Sol tık · Ayaklı zemin kur',
  jump: 'Zıpla', stairs: 'Merdiven', rail: 'Korkuluk', windowWall: 'Pencereli duvar',
  needSupport: 'Önce merdiven veya bağlantılı bir zemin kur', horde: 'Çığlığı duyan zombiler geliyor!',
  wall: 'Duvar', doorway: 'Kapılı duvar', floor: 'Zemin', roof: 'Çatı', partCost: '{value} odun',
  treeProgress: 'Sol tık · Ağacı kes ({value}/3)',
  woodCollected: '+3 odun', partPlaced: 'Yerleştirildi: {value}',
  slots: 'Eşya yuvaları', mapLabel: 'Köy yolları, evler, harabeler, pazar meydanı, sığınak ve oyuncu konumu', north: 'K',
  minimap: 'Mini harita', cellar: 'Bodrum', cellarHut: 'Bodrumlu baraka',
  ruin: 'Harabe', market: 'Pazar meydanı', farm: 'Terk edilmiş çiftlik', adapted: 'Uyarlandı',
  cedar: 'Sedirli', eastwatch: 'Doğukale', willow: 'Söğütlü', redhill: 'Kızıltepe',
  ridge: 'Sırtyayla', haven: 'Kuzeyhan', grove: 'Bağlar', quarry: 'Taşocak',
  harbor: 'Kuzeykent', mill: 'Değirmenköy', woods: 'Karaorman', clearing: 'İnşa alanı',
  homeVillage: 'Eski Köy', pinecross: 'Çamlıdere', eastgate: 'Doğukapı',
  bicycle: 'Bisiklet', mountBike: 'Bisiklete bin', riding: '{value} km/sa · W/S Pedal/fren · R Geri · A/D Dön · Yavaşla ve E ile in',
  medkit: 'İlk yardım çantası', food: 'Konserve', salvage: 'Kullanılabilir kereste',
  medkitHeal: '+45 can', foodHeal: '+45 tokluk, +10 can', salvageWood: '+2 odun', supplyWood: '+{value} odun',
  useSupply: 'Kullan · {value}', healthRestored: 'Can: {value}.',
};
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
  cedar: 'Cedar Vale', eastwatch: 'Eastwatch', willow: 'Willow Bend', redhill: 'Red Hill',
  ridge: 'Highridge', haven: 'Northhaven', grove: 'Orchard Hill', quarry: 'Stonepit',
  harbor: 'North City', mill: 'Millbrook', woods: 'Blackwood', clearing: 'Building site',
  homeVillage: 'Old Village', pinecross: 'Pinecross', eastgate: 'Eastgate',
  bicycle: 'Bicycle', mountBike: 'Ride bicycle', riding: '{value} km/h · W/S Pedal/brake · R Reverse · A/D Steer · Slow down and press E to dismount',
  medkit: 'First aid kit', food: 'Canned food', salvage: 'Salvaged timber',
  medkitHeal: '+45 health', foodHeal: '+45 food, +10 health', salvageWood: '+2 wood', supplyWood: '+{value} wood',
  useSupply: 'Use · {value}', healthRestored: 'Health: {value}.',
};

let language = 'tr';
try {
  if (localStorage.getItem('son-nobet-language') === 'en') language = 'en';
} catch {
  // The language selector also works when browser storage is unavailable.
}

export function t(key, value) {
  const text = (language === 'tr' ? tr : en)[key];
  return value === undefined ? text : text.replace('{value}', String(value));
}

export function applyLanguage(next = language) {
  language = next === 'en' ? 'en' : 'tr';
  document.documentElement.lang = language;
  document.title = t('title');
  for (const element of document.querySelectorAll('[data-text]')) element.textContent = t(element.dataset.text);
  for (const element of document.querySelectorAll('[data-label]')) element.setAttribute('aria-label', t(element.dataset.label));
  for (const button of document.querySelectorAll('[data-language]')) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language));
  }
  try { localStorage.setItem('son-nobet-language', language); } catch {
    // The current page retains the selection.
  }
}
