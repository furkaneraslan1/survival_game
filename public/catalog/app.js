const $ = id => document.getElementById(id);
const { models, categories, project: defaults } = await fetch('./catalog/models.json').then(response => response.json());
const storageKey = 'last-watch.catalog.v1';
const accessKeys = ['', 'tested', 'enterable', 'interior', 'door', 'scene', 'entrance', 'unknown'];
const params = new URL(location.href);
const collection = params.searchParams.get('collection');
const world = collection === 'world';
const farm = collection === 'farm';
const scoped = farm || world;
const expansion = await fetch('./catalog/world/index.json').then(response => response.json());
Object.assign(categories, expansion.groups);
models.push(...expansion.models.map(model => ({ ...model, collection: 'world' })));
const groupOf = model => model.group || model.code[0];
const sourceName = m => m.texture ? 'Poly Haven' : 'Sketchfab';
defaults.push(...expansion.models.filter(m => m.status === 'active').map(m => m.code));
const statuses = ['', 'project', 'active', 'ready', 'pending', 'unpicked'];
let status = statuses.slice(2).find(k => k === params.searchParams.get('project')) ?? (params.searchParams.has('project') ? 'project' : '');
if (scoped) status = '';
let access = accessKeys.find(key => key === params.searchParams.get('access')) || '';
const dictionary = {
  world: ['Yeni dünya ve aletler', 'World & tools'],
  worldHelp: ['Karakol, iç mekân, ekipman ve zemin seç. Test edilen girişler kartlarda işaretli. Kartlara not ekleyebilir, seçimlerini “Kodları kopyala” ile paylaşabilirsin.', 'Pick a station, interiors, gear and terrain. Look for the verified entrance badge. Add notes and share your picks with Copy codes.'],
  texture: ['Zemin dokusu · 1K renk önizlemesi', 'Surface texture · 1K color preview'],
  buildings: ['Girilebilir yapılar ↗', 'Enterable buildings ↗'],
  animationsPage: ['Animasyonlar ↗', 'Animations ↗'],
  used: ['Kullanılan modeller ↗', 'Used assets ↗'],
  entrance: ['Yalnızca giriş', 'Entrance only'],
  entranceHint: ['Bu model yalnızca bodrum girişini kapsıyor. İçerisi için ayrıca bir oda seç.', 'This model covers the cellar entrance only. Pick a separate interior.'],
  farm: ['Çiftlikler ve alt katlar', 'Farms and lower floors'],
  full: ['Tüm arşiv', 'Full library'],
  recommended: ['Önerilen', 'Recommended'],
  size: ['En küçük GLB', 'Smallest GLB'],
  farmHelp: ['Birden çok model seçebilirsin. Görsele tıklayıp hangi eve veya kata istediğini not et. “Kodları kopyala” ile sadece bu gruptaki seçimlerini paylaşabilirsin. Test edilen girişlerde “Oyunda ziyaret et” bağlantısını kullan.', 'Pick multiple models. Click a preview to note the house or floor. Copy codes includes only this collection. Use Visit in game to try tested entrances.'],
  unpicked: ['Seçmediklerim', 'Not picked'],
  project: ['Proje seçimi', 'Project picks'], status: ['Model durumu', 'Model status'],
  active: ['Oyunda', 'In game'], ready: ['Yerel önizleme', 'Local preview'],
  pending: ['Dosya bekleniyor', 'Awaiting file'],
  tested: ['Oyunda girilebilir', 'Enterable in game'],
  testedHint: ['Giriş oyunda yürüyerek test edildi.', 'Walked through the entrance in game.'],
  visit: ['Oyunda ziyaret et', 'Visit in game'],
  enterable: ['Girilebilir bina', 'Enterable building'],
  interior: ['İç mekân var', 'Has interior'],
  door: ['Kapı hareketlendirilebilir', 'Separate or movable door'],
  scene: ['İç mekân sahnesi', 'Interior scene'],
  unknown: ['Giriş belirsiz', 'Access unknown'],
  enterableHint: ['Yapımcı binaya girilebildiğini belirtiyor.', 'The creator describes this building as enterable.'],
  interiorHint: ['Yapımcı iç mekânı belirtmiş. Dışarıdan giriş doğrulanmadı.', 'The creator describes an interior. Access from outside is unconfirmed.'],
  doorHint: ['Kapı ayrı bir parça veya hareketlendirilebilir. İç mekân doğrulanmadı.', 'The door is separate or can be animated. An interior is unconfirmed.'],
  sceneHint: ['İstasyon, sığınak veya koridor gibi bir iç alan. Sokaktan bağlantı doğrulanmadı.', 'An interior such as a station, bunker or hallway. Street access is unconfirmed.'],
  unknownHint: ['Model açıklamasında giriş hakkında yeterli bilgi yok.', 'The listing gives too little information about entry.'],
  untested: ['Oyunda geçiş ve çarpışma testleri henüz yapılmadı.', 'Passage and collisions have not been tested in game.'],
  shelters: ['Barınaklar', 'Shelters'],
  brand: ['SON NÖBET', 'LAST WATCH'], library: ['Model arşivi', 'Model library'],
  mine: ['Seçimlerim', 'My picks'], play: ['Oyuna dön ↗', 'Back to game ↗'],
  all: ['Tüm modeller', 'All models'], categories: ['Kategoriler', 'Categories'],
  animated: ['Animasyonlu', 'Animated'], add: ['+ Bağlantı ekle', '+ Add link'],
  export: ['Listeyi indir', 'Export list'], copy: ['Kodları kopyala', 'Copy codes'],
  search: ['Kod, model veya tasarımcı ara', 'Search by code, model or creator'],
  empty: ['Bu filtrelere uygun model yok.', 'No models match these filters.'],
  sort: ['Sıralama', 'Sort'], order: ['Arşiv sırası', 'Library order'], likes: ['Beğeni', 'Likes'],
  downloads: ['İndirme', 'Downloads'], light: ['En az üçgen', 'Fewest triangles'],
  triangles: ['üçgen', 'triangles'], clips: ['Animasyon', 'Animation clips'],
  select: ['Seç', 'Select'], remove: ['Seçimden çıkar', 'Deselect'], close: ['Kapat', 'Close'],
  detail: ['İncele', 'Inspect'], selected: ['model seçildi', 'selected'],
  copied: ['Seçimlerin kopyalandı. Sohbete yapıştırabilirsin.', 'Copied. Paste your choices in the chat.'],
  notes: ['Önizlemeler Sketchfab ve Poly Haven sanatçılarına aittir. Beğeni ve indirme sayıları arşive eklenme anına aittir. Seçimler bu tarayıcıya kaydedilir. Oyuna eklenmesi için kodları sohbete gönder.',
    'Previews belong to their Sketchfab and Poly Haven creators. Likes and downloads are snapshots. Picks stay in this browser. Send your codes in chat to request integration.'],
  local: ['Tarayıcı kayıt yapamadı. Ayrılmadan önce listeyi indir.', 'Storage unavailable. Export your list before leaving.'],
  own: ['Eklediklerim', 'My links'], preview: ['3B görüntüle', 'View in 3D'],
  linkHelp: ['Ücretsiz ve CC BY 4.0 lisanslı bir Sketchfab modelinin bağlantısını yapıştır. Modelin önizlemesi listene eklenir.', 'Paste a free CC BY 4.0 Sketchfab model link to add its preview to the library.'],
  invalid: ['Model açılmadı. Bağlantıyı, erişimi ve lisansı kontrol et.', 'Cannot add model. Check the link, access and license.'],
  open: ['Kaynağı aç ↗', 'Open source ↗'], note: ['Seçim notu (isteğe bağlı)', 'Selection note (optional)'],
  heavy: ['Yüksek detay. Tarayıcı için sadeleştirme gerekebilir.', 'High detail. May need simplification for the browser.'],
  info: ['Kaynak modelin değerleri. İskelet ve oyun uyumu henüz doğrulanmadı.', 'Source model statistics. Rigging and gameplay compatibility are unverified.'],
};
categories.X = dictionary.own;
let state = {};
try {
  state = JSON.parse(localStorage.getItem(storageKey)) || {};
  if (state.language === undefined && localStorage.getItem('son-nobet-language') === 'en') state.language = 1;
} catch {}
const notes = state.notes || {};
let language = state.language === 1 ? 1 : 0;
const text = key => dictionary[key][language];
const number = n => n.toLocaleString(language ? 'en-US' : 'tr-TR');
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('ı', 'i');
const extra = Array.isArray(state.extra) ? state.extra : [];
const byCode = new Map([...models, ...extra].map(m => [m.code, m]));
const inCollection = m => !scoped || m.collection === collection;
const pickCodes = () => [...selected].filter(c => inCollection(byCode.get(c)));
const selected = new Set((Array.isArray(state.codes) ? state.codes : defaults).filter(c => byCode.has(c)));
let category = Object.keys(categories).find(key => key === params.searchParams.get('category')) || '';
let mine = false, animated = false, sort = 'order', timer;
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify({ codes: [...selected], extra, language, notes })); }
  catch { notify(text('local')); }
}
function notify(message) {
  clearTimeout(timer);
  $('toast').textContent = message;
  timer = setTimeout(() => { $('toast').textContent = ''; }, 3500);
}
function el(tag, className, content) {
  const node = document.createElement(tag);
  node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}
function button(label, action, className = '') {
  const node = el('button', className, label);
  node.onclick = action;
  return node;
}
function link(url, label, className = '') {
  const node = el('a', className, label);
  node.href = url;
  node.target = '_blank';
  node.rel = 'noopener noreferrer';
  return node;
}
function image(m) {
  const img = el('img', '');
  img.loading = 'lazy';
  img.src = m.cover || './catalog/images/' + m.code + '.webp';
  img.alt = m.title;
  return img;
}
function pick(m) {
  if (selected.has(m.code)) selected.delete(m.code);
  else selected.add(m.code);
  save();
  if (mine || status === 'unpicked') render();
  else {
    const card = $(m.code);
    if (card) updateCard(card, m);
    tray();
  }
}
function updateCard(card, m) {
  const active = selected.has(m.code);
  card.classList.toggle('selected', active);
  const mark = card.querySelector('.pick');
  mark.textContent = active ? '✓' : '+';
  mark.setAttribute('aria-pressed', active);
  mark.setAttribute('aria-label', text(active ? 'remove' : 'select') + ' ' + m.code);
}
const icons = {
  likes: 'M12 21 3 12C-3 4 7 0 12 7 17 0 27 4 21 12Z',
  downloads: 'M12 2V16M6 10l6 6 6-6M3 16v5h18v-5',
  triangles: 'M12 3 22 21H2Z',
};
function stats(m) {
  const meta = el('div', 'meta');
  for (const [key, val] of [['likes', m.likes], ['downloads', m.downloads], ['triangles', m.faces]]) {
    if (val == null) continue;
    const span = el('span', '');
    span.title = text(key);
    span.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + icons[key] + '"/></svg>';
    span.append(number(val));
    meta.append(span);
  }
  return meta;
}
function card(m) {
  const item = el('article', '');
  item.id = m.code;
  const cover = button('', () => detail(m), 'cover');
  cover.setAttribute('aria-label', text('detail') + ' ' + m.code);
  cover.append(image(m), el('span', 'code', m.code), el('span', 'zoom', '⤢'));
  if (m.animations) cover.append(el('span', 'motion', '▶ ' + m.animations));
  const body = el('div', 'caption');
  const title = button(m.title, () => detail(m));
  title.title = m.title;
  body.append(title, link(m.url, m.author + ' · ' + sourceName(m) + ' ↗', 'byline'), stats(m));
  if (m.caption) {
    body.append(el('div', 'suggestion', m.caption[language]));
    if (m.size) body.append(el('span', 'access', 'GLB ' + (m.size / 1048576).toFixed(1) + ' MB'));
    if (m.recommended) cover.append(el('span', 'recommended', text('recommended')));
  }
  if (m.texture) body.append(el('span', 'access', text('texture')));
  if (m.status) body.append(el('span', 'access ' + m.status, text(m.status)));
  if (m.access) body.append(el('span', 'access ' + m.access, text(m.access)));
  item.append(cover, button('', () => pick(m), 'pick'), body);
  updateCard(item, m);
  return item;
}
function tray() {
  const picks = pickCodes().map(c => byCode.get(c));
  $('stack').replaceChildren(...picks.slice(-5).map(image));
  $('view').textContent = picks.length + ' ' + text('selected');
  $('counter').textContent = picks.length;
  $('download').disabled = $('copy').disabled = !picks.length;
}
function setAccess(key) {
  access = key;
  if (key) params.searchParams.set('access', key);
  else params.searchParams.delete('access');
  history.replaceState(null, '', params);
}
function renderAccess(list) {
  const buttons = accessKeys.filter(key => !scoped || !key || list.some(m => m.access === key)).map(key => {
    const count = list.filter(m => (!category || category === groupOf(m)) && (!key || key === m.access)).length;
    const btn = button(text(key || 'all'), () => {
      setAccess(key);
      render();
    });
    btn.append(el('small', '', count));
    btn.setAttribute('aria-pressed', key === access);
    return btn;
  });
  $('access').replaceChildren(...buttons);
  $('accessHint').hidden = !access;
  $('accessHint').textContent = access ? text(access + 'Hint') + (access === 'tested' ? '' : ' ' + text('untested')) : '';
}
function render() {
  const unpicked = status === 'unpicked';
  const pool = unpicked ? [...byCode.values()].filter(m => !selected.has(m.code))
    : status ? defaults.map(c => byCode.get(c)) : [...byCode.values()];
  $('status').value = status;
  const query = fold($('query').value.trim());
  let list = pool.filter(m => inCollection(m) && (!mine || selected.has(m.code)) &&
    (!status || unpicked || status === 'project' || status === m.status) && (!animated || m.animations) &&
    fold([m.code, m.title, m.tag, m.author, ...(m.caption || []), ...categories[groupOf(m)]].join(' ')).includes(query));
  renderAccess(list);
  if (access) list = list.filter(m => m.access === access);
  const tabs = [];
  for (const k of ['', ...Object.keys(categories)]) {
    const count = k ? list.filter(m => groupOf(m) === k).length : list.length;
    if (scoped && k && !models.some(m => inCollection(m) && groupOf(m) === k)) continue;
    if (k === 'X' && !extra.length) continue;
    const btn = button(k ? categories[k][language] : text('all'), () => {
      category = k;
      if (k) params.searchParams.set('category', k);
      else params.searchParams.delete('category');
      history.replaceState(null, '', params);
      render();
      window.scrollTo(0, 0);
    });
    btn.append(el('small', '', count));
    btn.setAttribute('aria-pressed', category === k);
    tabs.push(btn);
  }
  const scroll = $('categories').scrollLeft;
  $('categories').replaceChildren(...tabs);
  $('categories').scrollLeft = scroll;
  if (category) list = list.filter(m => groupOf(m) === category);
  if (sort !== 'order') list.sort((a,b) => sort === 'light' ? (a.faces ?? Infinity) - (b.faces ?? Infinity) : sort === 'size' ? (a.size ?? Infinity) - (b.size ?? Infinity) : (b[sort] ?? -1) - (a[sort] ?? -1));
  $('heading').textContent = category ? categories[category][language] : text(mine ? 'mine' : access || status || (scoped ? collection : 'all'));
  $('count').textContent = list.length;
  $('gallery').replaceChildren(...list.map(card));
  $('empty').hidden = !!list.length;
  $('library').setAttribute('aria-pressed', !mine);
  $('selection').setAttribute('aria-pressed', mine);
  $('animated').setAttribute('aria-pressed', animated);
  tray();
}
function translate() {
  document.documentElement.lang = language ? 'en' : 'tr';
  document.title = text('brand') + ' · ' + text('library');
  for (const node of document.querySelectorAll('[data-i]')) node.textContent = text(node.dataset.i);
  $('lang').textContent = language ? 'TR' : 'EN';
  $('query').placeholder = text('search');
  $('query').setAttribute('aria-label', text('search'));
  $('collection').textContent = text(scoped ? 'full' : 'farm');
  $('collection').href = scoped ? './secim.html' : './secim.html?collection=farm';
  $('farm-help').hidden = !scoped;
  if (world) $('farm-help').textContent = text('worldHelp');
  $('world-link').hidden = world;
  for (const id of ['status', 'animated', 'import']) $(id).hidden = scoped;
  $('status').setAttribute('aria-label', text('status'));
  $('status').replaceChildren(...statuses.map(key => {
    const count = key === 'project' ? defaults.length : models.filter(m => m.status === key).length;
    if (key === 'unpicked') return new Option(text(key), key);
    return new Option(key ? text(key) + ' (' + count + ')' : text('status'), key);
  }));
  $('sort').setAttribute('aria-label', text('sort'));
  $('close').setAttribute('aria-label', text('close'));
  $('sort').replaceChildren(...['order','likes','downloads','light', ...(scoped ? ['size'] : [])].map(k => new Option(text(k), k)));
  $('sort').value = sort;
  render();
}
const dialog = $('dialog');
function show(...nodes) {
  $('content').replaceChildren(...nodes);
  if (!dialog.open) dialog.showModal();
}
$('close').onclick = () => dialog.close();
dialog.onclose = () => $('content').replaceChildren();
function detail(m) {
  const viewer = el('div', 'viewer');
  viewer.append(image(m));
  const panel = el('div', 'detail');
  const actions = el('div', 'actions');
  const preview = button(text('preview'), () => {
    const frame = el('iframe', '');
    frame.src = ['ready', 'active'].includes(m.status) ? './?model=' + m.code : 'https://sketchfab.com/models/' + m.url.slice(-32) + '/embed?autostart=1';
    frame.title = m.title;
    frame.allowFullscreen = true;
    viewer.replaceChildren(frame);
    preview.disabled = true;
  });
  const toggle = button(text(selected.has(m.code) ? 'remove' : 'select'), () => {
    pick(m);
    dialog.close();
  }, 'primary');
  const note = el('input', '');
  note.placeholder = text('note');
  note.setAttribute('aria-label', text('note'));
  note.maxLength = 240;
  note.value = notes[m.code] || '';
  note.oninput = () => {
    notes[m.code] = note.value.trim();
    save();
  };
  preview.hidden = !!m.texture;
  actions.append(toggle, preview, link(m.url, text('open')));
  if (m.visit) actions.append(link('./?' + m.visit, text('visit')));
  panel.append(el('h3', '', m.code + ' · ' + m.title), link(m.url, m.author + ' · ' + sourceName(m) + ' ↗'), ' / ',
    m.license === 'CC0' ? link('https://creativecommons.org/publicdomain/zero/1.0/', 'CC0') : link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'), stats(m),
    el('p', '', m.texture ? text('texture') : number(m.faces) + ' ' + text('triangles') + '   ·   ' + text('clips') + ' ' + m.animations +
      (m.size ? '   ·   GLB ' + (m.size / 1048576).toFixed(1) + ' MB' : '')),
    el('p', '', m.texture ? '' : (m.status ? text(m.status) : text('info')) + (m.faces > 100000 ? ' ' + text('heavy') : '')), note, actions);
  if (m.caption) note.before(el('p', 'suggestion', m.caption[language]));
  if (m.access) note.before(el('strong', 'access ' + m.access, text(m.access)),
    el('p', '', text(m.access + 'Hint') + (m.access === 'tested' ? '' : ' ' + text('untested'))));
  show(viewer, panel);
}
function changePage(selection) {
  if (scoped) setAccess('');
  status = '';
  if (params.searchParams.has('project') || params.searchParams.has('category')) {
    params.searchParams.delete('category');
    params.searchParams.delete('project');
    history.replaceState(null, '', params);
  }
  mine = selection;
  $('query').value = category = '';
  animated = false;
  render();
  window.scrollTo(0, 0);
}
$('library').onclick = () => changePage(false);
$('reset').onclick = () => {
  setAccess('');
  changePage(false);
};
$('selection').onclick = $('view').onclick = () => changePage(true);
$('query').oninput = () => { render(); window.scrollTo(0, 0); };
$('status').onchange = e => {
  status = e.target.value;
  if (status) params.searchParams.set('project', status);
  else params.searchParams.delete('project');
  history.replaceState(null, '', params);
  render();
};
$('sort').onchange = e => { sort = e.target.value; render(); };
$('animated').onclick = () => { animated = !animated; render(); };
$('lang').onclick = () => { language = 1 - language; save(); translate(); };
$('copy').onclick = async () => {
  const codes = pickCodes().map(c => {
    const id = c[0] === 'X' ? c + ' ' + byCode.get(c).url : c;
    return notes[c] ? id + ' (' + notes[c] + ')' : id;
  }).join(' + ');
  try {
    await navigator.clipboard.writeText(codes);
    notify(text('copied'));
  } catch {
    const area = el('textarea', '');
    area.value = codes;
    area.readOnly = true;
    const panel = el('div','detail');
    panel.append(el('h3', '', text('copy')), area);
    show(panel);
    area.select();
  }
};
$('download').onclick = () => {
  const items = pickCodes().map(code => {
    const { title, author, url, faces, animations } = byCode.get(code);
    return { code, title, author, url, faces, animations, note: notes[code] || '', license: byCode.get(code).license || 'CC BY 4.0' };
  });
  const href = URL.createObjectURL(new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' }));
  const anchor = el('a', '');
  anchor.href = href;
  anchor.download = 'last-watch-models.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
};
$('import').onclick = () => {
  const form = el('form', 'detail');
  const input = el('input', '');
  input.type = 'url';
  input.placeholder = 'https://sketchfab.com/3d-models/…';
  input.required = true;
  const error = el('p', '');
  const submit = el('button', 'primary', text('add'));
  form.append(el('h3', '', text('add')), el('p', '', text('linkHelp')), input, error, submit);
  show(form);
  input.focus();
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    try {
      const url = new URL(input.value);
      const id = url.pathname.match(/([a-f0-9]{32})\/?$/i)?.[1]?.toLowerCase();
      if (!id || !['sketchfab.com','www.sketchfab.com'].includes(url.hostname)) throw Error();
      let model = [...byCode.values()].find(m => m.url.endsWith(id));
      if (!model) {
        const response = await fetch('https://api.sketchfab.com/v3/models/' + id);
        const m = await response.json();
        if (!response.ok || !m.isDownloadable || m.isAgeRestricted || !m.license?.url.endsWith('/by/4.0/')) throw Error();
        if (!form.isConnected) return;
        const images = m.thumbnails.images;
        model = {
          code: 'X' + (extra.length + 1), title: m.name, author: m.user.displayName || m.user.username,
          url: m.viewerUrl, faces: m.faceCount, likes: m.likeCount, downloads: m.downloadCount,
          animations: m.animationCount, cover: (images.find(i => i.width >= 640) || images.at(-1)).url,
        };
        extra.push(model);
        byCode.set(model.code, model);
        save();
      }
      changePage(false);
      detail(model);
    } catch {
      error.textContent = text('invalid');
    } finally {
      submit.disabled = false;
    }
  };
};
translate();
