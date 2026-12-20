import { place } from './buildings/places.js';
const $ = id => document.getElementById(id);
const [archive, parts, selection, motions, world] = await Promise.all(['models', 'parts', 'selection', 'motions/clips', 'world/index'].map(name =>
  fetch('./catalog/' + name + '.json').then(response => response.json())));
const groups = {
  all: ['Tüm koleksiyon', 'All assets'], current: ['Harita seçimi', 'Map selection'], houses: ['Tüm binalar', 'All buildings'],
  homes: ['Evler ve ahırlar', 'Houses & barns'], village: ['Köy evleri', 'Village homes'],
  city: ['Şehir yapıları', 'City buildings'], legacy: ['Eski yerleşimler', 'Earlier settlements'],
  below: ['İç mekân ve metro', 'Interiors & metro'], people: ['Karakter ve hareket', 'Cast & motion'],
  nature: ['Doğa', 'Nature'], vehicle: ['Araçlar', 'Vehicles'], loot: ['Ekipman ve gıda', 'Gear & food'],
  props: ['Mobilya ve çevre', 'Furniture & props'], parts: ['Yapı parçaları', 'Building parts'],
  build: ['İnşa menüsü', 'Construction'], texture: ['Yüzeyler', 'Surfaces'],
  icons: ['Eşya simgeleri', 'Item icons'], scene: ['Oyun sahneleri', 'Game scenes']
};
const statuses = {
  any: ['Tüm durumlar', 'All statuses'], active: ['Oyunda', 'In game'], base: ['Oyun paketi', 'Game kit'],
  past: ['Eski sürüm', 'Previous version'], preview: ['Önizleme', 'Preview'],
  backup: ['Yedek', 'Fallback'], local: ['Yerel paket', 'Local pack']
};
const labels = {
  buildings: ['Girilebilir yapılar ↗', 'Enterable buildings ↗'],
  animationsPage: ['Animasyonlar ↗', 'Animations ↗'],
  brand: ['SON NÖBET', 'LAST WATCH'], library: ['Koleksiyon', 'Collection'], mine: ['Seçtiklerim', 'My picks'],
  archive: ['Tüm adaylar', 'All candidates'], play: ['Oyna', 'Play'], shelters: ['Barınaklar', 'Shelters'],
  categories: ['Kategoriler', 'Categories'], query: ['Kod veya isim ara', 'Find a code or name'],
  help: ['+ ile seç. Yerleşim notu için görsele tıkla. Seçimlerin bu tarayıcıda saklanır.',
    'Select with +. Open an image to add placement notes. Picks are saved in this browser.'],
  tested: ['Girişi doğrulananlar', 'Verified entrances'], verified: ['Girilebilir', 'Enterable'],
  empty: ['Burada eşleşen seçim yok.', 'No matching items.'], all: ['Hepsini göster', 'Show all'],
  note: ['Yerleşim notu', 'Placement note'], hint: ['Örn. Orman kenarına, kapısı yola baksın', 'E.g. Forest edge, door facing the road'],
  add: ['Seç', 'Select'], remove: ['Kaldır', 'Remove'], save: ['Seç ve kaydet', 'Select and save'],
  visit: ['Oyunda gör', 'Visit in game'], export: ['JSON indir', 'Save JSON'], copy: ['Listeyi kopyala', 'Copy list'],
  copied: ['Kodlar ve notlar kopyalandı.', 'Codes and notes copied.'], error: ['Tarayıcı kaydedemedi.', 'Browser storage unavailable.']
};
const key = 'last-watch.collection.v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
const lang = 1;
const t = value => Array.isArray(value) ? value[lang] : value;
const label = id => t(labels[id]);
const category = { FBV: 'homes', MYSUG: 'below', ZK: 'people', D: 'nature', T: 'vehicle', WEL: 'loot', ICP: 'props' };
const models = archive.models.filter(m => archive.project.includes(m.code) || m.code === 'Z2').map(m => ({
  ...place(m), group: Object.entries(category).find(([letters]) => letters.includes(m.code[0]))[1],
  status: ['Z2', 'M1', 'M2', 'S9'].includes(m.code) ? 'past' : m.status === 'ready' ? 'preview' : m.status,
  image: './catalog/images/' + m.code + '.webp'
}));
// The external world archive also has a PD13 (burned cars). Prefer the built precinct here.
const builtSites = [
  { code: 'HC01', title: 'North City Hospital', group: 'city', visit: 'site=clinic' },
  { code: 'PD13', title: 'East Block Police', group: 'city', visit: 'site=PD13' },
  { code: 'MT11', title: 'Kingsway Metro', group: 'below', visit: 'metro=1' },
];
for (const m of builtSites) {
  models.push({ ...m, status: 'active', access: 'tested', image: './catalog/used/' + m.code + '.webp' });
}
for (const m of world.models.filter(m => selection.includes(m.code) && !builtSites.some(s => s.code === m.code))) {
  const group = m.texture ? 'texture' : m.group === 'PS' ? 'city' : m.group === 'PD' ? 'below' : 'loot';
  models.push({ ...m, group, image: m.cover });
}
for (const entry of parts) models.push({ ...place(entry), image: './catalog/used/' + entry.code + '.webp' });
for (const m of motions.filter(m => selection.includes(m.code))) {
  models.push({ code: m.code, title: m.title, group: 'people', status: 'active', motion: true,
    image: './catalog/motions/' + m.code + '-still.webp' });
}
const inGroup = (m, id) => id === 'all' || (id === 'current' && selection.includes(m.code)) || m.group === id ||
  (id === 'houses' && ['homes', 'village', 'city', 'legacy'].includes(m.group));
models.sort((a, b) => Object.keys(groups).indexOf(a.group) - Object.keys(groups).indexOf(b.group) ||
  a.code.localeCompare(b.code, 'en', { numeric: true }));
const url = new URL(location.href);
let group = url.searchParams.get('group');
if (!Object.hasOwn(groups, group)) group = 'all';
let mine = false;
let tested = false;
const picks = new Map(models.filter(m => Object.hasOwn(saved.notes || {}, m.code)).map(m => [m.code, saved.notes[m.code]]));
const chosen = () => models.filter(m => picks.has(m.code));

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function button(text, action, cls) {
  const node = el('button', text, cls);
  node.onclick = action;
  return node;
}

function image(m) {
  const img = el('img');
  img.loading = 'lazy';
  img.src = m.image;
  img.alt = m.code + ' · ' + t(m.title);
  return img;
}

function persist() {
  try { localStorage.setItem(key, JSON.stringify({ lang, notes: Object.fromEntries(picks) })); }
  catch { $('toast').textContent = label('error'); }
}

function change(m, note) {
  if (note === undefined) picks.delete(m.code);
  else picks.set(m.code, note);
  persist();
  if ($('dialog').open) $('dialog').close();
  if (mine) render();
  else {
    $('card-' + m.code).replaceWith(card(m));
    updateBar();
  }
}

function details(m) {
  const viewer = el('div', '', 'viewer');
  viewer.append(image(m));
  const panel = el('div', '', 'detail');
  const note = el('input');
  note.value = picks.get(m.code) || '';
  note.placeholder = label('hint');
  note.setAttribute('aria-label', label('note'));
  const actions = el('div', '', 'actions');
  const save = () => change(m, note.value.trim());
  note.onkeydown = e => { if (e.key === 'Enter') save(); };
  actions.append(button(label('save'), save, 'primary'));
  if (picks.has(m.code)) actions.append(button(label('remove'), () => change(m)));
  function link(href, text) {
    const a = el('a', text);
    Object.assign(a, { href, target: '_blank', rel: 'noopener' });
    actions.append(a);
  }
  if (m.motion) link('./animasyon.html?clip=' + m.code, label('play'));
  if (!m.texture && m.url && m.status !== 'past') link('./?model=' + m.code, '3D');
  if (m.visit && m.status === 'active') link('./?' + m.visit, label('visit'));
  if (m.url) link(m.url, m.texture ? 'Poly Haven' : 'Sketchfab');
  panel.append(el('h3', m.code + ' · ' + t(m.title)), el('p', [m.author, t(groups[m.group]), t(statuses[m.status])].filter(Boolean).join(' · ')), note, actions);
  $('content').replaceChildren(viewer, panel);
  $('dialog').showModal();
  $('dialog').scrollTop = 0;
}

function card(m) {
  const selected = picks.has(m.code);
  const item = el('article', '', selected ? 'selected' : '');
  item.id = 'card-' + m.code;
  const open = () => details(m);
  const cover = button('', open, 'cover');
  cover.append(image(m), el('span', m.code, 'code'), el('span', '⤢', 'zoom'));
  const pick = button(selected ? '✓' : '+', () => change(m, selected ? undefined : ''), 'pick');
  pick.setAttribute('aria-label', label(selected ? 'remove' : 'add') + ' ' + m.code);
  pick.setAttribute('aria-pressed', selected);
  const caption = el('div', '', 'caption');
  caption.append(button(t(m.title), open), el('span', [t(groups[m.group]), m.author].filter(Boolean).join(' · '), 'byline'),
    el('span', t(statuses[m.status]), 'access ' + m.status));
  if (m.access === 'tested') caption.append(el('span', label('verified'), 'access tested'));
  if (selected) caption.append(button(picks.get(m.code) || '+ ' + label('note'), open, 'note'));
  item.append(cover, pick, caption);
  return item;
}

function updateBar() {
  $('counter').textContent = picks.size;
  $('stack').replaceChildren(...chosen().slice(0, 5).map(image));
  $('view').textContent = label('mine') + ' (' + picks.size + ')';
  $('copy').disabled = $('download').disabled = !picks.size;
}

function render() {
  const query = $('query').value.trim().toLowerCase();
  const status = $('status').value;
  const visible = models.filter(m => (!mine || picks.has(m.code)) && inGroup(m, group) &&
    (status === 'any' || m.status === status) && (!tested || m.access === 'tested') &&
    [m.code, m.title, m.tag, m.author, picks.get(m.code)].join(' ').toLowerCase().includes(query));
  $('library').setAttribute('aria-pressed', !mine);
  $('selection').setAttribute('aria-pressed', mine);
  $('tested').setAttribute('aria-pressed', tested);
  $('heading').textContent = mine ? label('mine') : t(groups[group]);
  $('count').textContent = visible.length;
  $('gallery').replaceChildren(...visible.map(card));
  $('empty').hidden = !!visible.length;
  for (const node of $('categories').children) node.setAttribute('aria-pressed', node.dataset.group === group);
  updateBar();
}

function browse(id = 'all', review = false) {
  group = id;
  mine = review;
  tested = false;
  $('query').value = '';
  $('status').value = 'any';
  url.searchParams.set('group', id);
  history.replaceState(null, '', url);
  render();
  window.scrollTo(0, 0);
}

function translate() {
  document.documentElement.lang = lang ? 'en' : 'tr';
  document.title = label('brand') + ' · ' + label('library');
  for (const node of document.querySelectorAll('[data-i]')) node.textContent = label(node.dataset.i);
  $('query').placeholder = label('query');
  const status = $('status').value || 'any';
  $('status').replaceChildren(...Object.entries(statuses).map(([id, name]) => new Option(t(name), id)));
  $('status').value = status;
  $('categories').replaceChildren(...Object.entries(groups).map(([id, name]) => {
    const node = button(t(name), () => browse(id, mine));
    node.dataset.group = id;
    node.append(el('small', String(models.filter(m => inGroup(m, id)).length)));
    return node;
  }));
  render();
}

$('query').oninput = $('status').onchange = render;
$('tested').onclick = () => { tested = !tested; render(); };
$('selection').onclick = $('view').onclick = () => browse('all', true);
$('library').onclick = $('reset').onclick = () => browse();
$('close').onclick = () => $('dialog').close();
$('copy').onclick = async () => {
  const lines = chosen().filter(m => picks.get(m.code)).map(m => m.code + ' — ' + picks.get(m.code));
  const text = [chosen().map(m => m.code).join(' + '), ...lines].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    $('toast').textContent = label('copied');
    setTimeout(() => { $('toast').textContent = ''; }, 2200);
  } catch { window.prompt(label('copy'), text); }
};
$('download').onclick = () => {
  const list = chosen().map(m => ({ code: m.code, title: t(m.title), note: picks.get(m.code) }));
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' }));
  a.download = 'son-nobet.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
translate();
