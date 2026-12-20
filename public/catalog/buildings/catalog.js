import { place } from './places.js';

const [archive, world, parts, assets, realistic] = await Promise.all(
  ['models', 'world/index', 'parts', 'buildings/assets', 'buildings/real'].map(name =>
    fetch('./catalog/' + name + '.json').then(response => response.json()))
);
const plans = { 0:6, 3:8, 4:5, 5:4, 6:2, 7:1, 8:7, 9:6, 11:7, 12:9, 13:2, 14:8,
  15:5, 22:10, 23:4, 27:8, 47:3, 51:3, 52:7, 56:5, 59:2 };
const local = code => './catalog/buildings/' + code + '.webp';

function describe(m) {
  const c = m.code;
  const group = /^(CT|ST|PS|S)/.test(c) ? 'city' : /^(B|V|F|H|R|UNI)/.test(c) ? 'rural' : 'rooms';
  if (m.access !== 'tested') return { ...m, group, view:'archive', entry:m.access, motion:'unknown' };
  const plan = plans[Number(c.slice(2))];
  const door = c.startsWith('CT') || c === 'ST7';
  const entry = /^U[45]$/.test(c) ? 'stairs' : group === 'rooms' ? 'room' : 'inside';
  const motion = door ? 'door' : c === 'Y1' ? 'hatch' : /^F|^PS08/.test(c) ? 'loot' : 'walk';
  const interior = /^(CT|ST[56]|PS08|PD02)/.test(c) && local(c);
  return { ...m, group, view:'live', entry, motion, interior, plan:c.startsWith('CT') && plan };
}

export const models = [
  ...archive.models.map(m => ({ ...m, cover:'./catalog/images/' + m.code + '.webp' })),
  ...world.models,
  ...parts.map(m => ({ ...m, cover:'./catalog/used/' + m.code + '.webp' }))
].map(place).filter(m => ['tested','interior','enterable'].includes(m.access)).map(describe);
for (const m of assets) {
  models.push({ ...m, cover:local(m.code), view:m.source === 'Unity' ? 'unity' : 'glb' });
}

models.push({
  code:'RW01', view:'real', group:'rural', entry:'inside', motion:'door', visit:'site=RW01',
  title:['Orman atölyesi','Forest workshop'], author:'Son Nöbet · Poly Haven',
  cover:local('RW01'), interior:local('RW01-in'), size:2972268, faces:1992, texture:1024,
  workshop:true,
  note:['Orman atölyesinin kapısını E ile aç. Arka sağdaki sandıkta balta ve hurda var.',
    'Press E to open the forest workshop. Search the back-right chest for an axe and scrap.']
});
for (const m of realistic) {
  const alias = { RE01:'B1', RE07:'G7' }[m.code];
  const place = alias && models.find(asset => asset.code === alias);
  if (place) Object.assign(m, { visit:place.visit, entry:place.entry, motion:place.motion,
    note:['Haritada ' + alias + ' olarak mevcut.', 'Already in game as ' + alias + '.'] });
  if (m.code === 'RE02') Object.assign(m, { visit:'site=RE02', entry:'inside', motion:'walk',
    note:['Üç açık garaj. Kapalı bölüm çıkarıldı. Oyunda 1K dokular kullanılır.',
      'Three open garages with 1K textures. The sealed bay was removed.'] });
  models.push({ ...m, view:'real', cover:'./catalog/buildings/' + m.code + '.jpg' });
}

const concepts = [
  ['city', 'UN01 UN07 UN09', ['Tahliye edilmiş apartman','Evacuated apartments'],
    ['Alt katta devrilmiş koltuklarla bir daireyi daralt. Üst katta sessiz bir yatak odası ve aranabilir komodin bırak. Ortak merdiveni açık tut. Mobilyaları kat bazında yükle.',
     'Narrow one ground-floor flat with overturned sofas. Leave a quiet bedroom with a searchable nightstand upstairs. Keep stairs clear and stream furniture by floor.']],
  ['rural', 'UN02 GL17', ['Göl kenarında avcı evi','Lakeside hunting cabin'],
    ['Girişe botluk, pencereye çalışma masası, sobanın yanına erzak dolabı koy. Tek çekmeceyi E ile aranabilir yap. Sabit mobilyaların ışığını önceden hesapla.',
     'Put boots by the entrance, a desk by the window and supplies near the stove. Let E search one drawer. Bake lighting for fixed furniture.']],
  ['rural', 'GL06 GL18 GL16', ['Terk edilmiş çiftlik','Abandoned farm'],
    ['Mutfaktan kilere dar bir geçiş aç. Çekmeceyi kapının hareket alanından uzak tut. Kapı sesine zombi tepkisi ekle. Tekrarlanan duvarlarda aynı malzemeyi kullan.',
     'Link the kitchen to a narrow pantry. Keep the drawer clear of the door swing. Let door noise attract zombies. Share one material across repeated walls.']],
  ['city', 'GL03 GL13 GL20', ['Yol üstü market','Roadside market'],
    ['Raflar arasında iki kaçış rotası bırak. Kasayı vitrine, aranabilir masayı arka ofise yerleştir. Cam yüzeyleri sınırlı kullan ve uzaktan raf içeriklerini gizle.',
     'Leave two escape routes through the shelves. Place the register by the window and the searchable desk in the office. Limit glass and hide shelf contents at a distance.']]
];
export const designs = concepts.map(([group, codes, title, note], index) => {
  const items = codes.split(' ');
  return { code:'ID0' + (index + 1), items, group, title, note, view:'design', cover:local(items[0]) };
});
