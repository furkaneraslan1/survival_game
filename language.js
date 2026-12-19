const tr = {
  title: 'Son Nöbet', health: 'Can', score: 'Skor', wave: 'Dalga', weapon: 'Silah',
  move: 'Hareket', sprint: 'Koş', attack: 'Saldır', interact: 'Etkileşim', inventory: 'Envanter', map: 'Harita',
  mouse: 'Fare', leftClick: 'Sol tık', look: 'Bakış',
  intro: 'Köy sessizliğe gömüldü. Etrafı keşfet, malzeme topla ve hayatta kal.',
  start: 'Oyuna başla', retry: 'Tekrar oyna', resume: 'Oyuna dön',
  pause: 'Oyun duraklatıldı.', death: 'Nöbet sona erdi. Skorun: {value}.',
  bagNone: 'Çanta yok', empty: 'Boş', held: 'Elde', useBandage: 'Bandajı kullan',
  bandageUsed: 'Bandaj kullanıldı. Can: {value}.', largerBag: 'Daha büyük bir çantan var',
  hasKnife: 'Zaten bir bıçağın var', full: 'Envanter dolu · Tab',
  openDoor: 'Kapıyı aç', closeDoor: 'Kapıyı kapat', take: 'Al: {value}',
  gun: 'Tabanca', knife: 'Bıçak', bandage: 'Bandaj', smallPack: 'Küçük çanta', largePack: 'Büyük çanta',
  melee: 'Yakın dövüş', healing: '+20 can', position: 'Konumun', enterable: 'Girilebilir ev',
  axe: 'Balta', hasAxe: 'Zaten bir baltan var', axeType: 'Yakın dövüş ve ağaç kesme', wood: 'Odun', construction: 'Yaptığın yapı',
  build: 'İnşa et', buildReady: 'Sol tık · Yerleştir · R döndür · X iptal',
  buildBlocked: 'Düz ve boş bir yer seç · R döndür · X iptal',
  unsupportedRoof: 'Çatı için karşılıklı iki duvar gerekir', woodCost: '{value} odun gerekir',
  choosePart: 'Yapı parçası seç', buildHelp: 'Sol tıkla yerleştir. R ile duvarı diğer kenara al, X ile yerleştirmeyi bitir. Çatı karşılıklı iki duvara oturur.',
  wall: 'Duvar', doorway: 'Kapılı duvar', floor: 'Zemin', roof: 'Çatı', partCost: '{value} odun',
  treeProgress: 'Sol tık · Ağacı kes ({value}/3)',
  woodPickup: 'Odunu topla (+3)', woodCollected: '+3 odun', partPlaced: 'Yerleştirildi: {value}',
  slots: 'Eşya yuvaları', mapLabel: 'Yollar, evler ve oyuncu konumu', north: 'K',
};
const en = {
  title: 'Last Watch', health: 'Health', score: 'Score', wave: 'Wave', weapon: 'Weapon',
  move: 'Move', sprint: 'Sprint', attack: 'Attack', interact: 'Interact', inventory: 'Inventory', map: 'Map',
  mouse: 'Mouse', leftClick: 'Left click', look: 'Look',
  intro: 'The village has gone quiet. Explore, gather supplies and survive.',
  start: 'Start game', retry: 'Play again', resume: 'Resume game',
  pause: 'Game paused.', death: 'Your watch is over. Score: {value}.',
  bagNone: 'No backpack', empty: 'Empty', held: 'Equipped', useBandage: 'Use bandage',
  bandageUsed: 'Bandage used. Health: {value}.', largerBag: 'You have a larger backpack',
  hasKnife: 'You already have a knife', full: 'Inventory full · Tab',
  openDoor: 'Open door', closeDoor: 'Close door', take: 'Take: {value}',
  gun: 'Pistol', knife: 'Knife', bandage: 'Bandage', smallPack: 'Small backpack', largePack: 'Large backpack',
  melee: 'Melee', healing: '+20 health', position: 'Your position', enterable: 'Enterable house',
  axe: 'Axe', hasAxe: 'You already have an axe', axeType: 'Melee and woodcutting', wood: 'Wood', construction: 'Your structure',
  build: 'Build', buildReady: 'Left click · Place · R rotate · X cancel',
  buildBlocked: 'Choose a flat, clear spot · R rotate · X cancel',
  unsupportedRoof: 'A roof needs two opposite walls', woodCost: 'Requires {value} wood',
  choosePart: 'Choose a building piece', buildHelp: 'Left click to place. Press R to move a wall to another edge, and X to stop placing. Roofs rest on two opposite walls.',
  wall: 'Wall', doorway: 'Wall with door', floor: 'Floor', roof: 'Roof', partCost: '{value} wood',
  treeProgress: 'Left click · Chop tree ({value}/3)',
  woodPickup: 'Collect wood (+3)', woodCollected: '+3 wood', partPlaced: 'Placed: {value}',
  slots: 'Inventory slots', mapLabel: 'Roads, houses and player position', north: 'N',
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
