import { models, designs } from './catalog.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let en = params.get('lang') === 'en';
const t = value => Array.isArray(value) ? value[Number(en)] : value;
const labels = {
  real:['Gerçekçi yapılar','Realistic assets'],
  realHelp:['Oyunda aç bağlantısıyla haritadaki konuma geç. Diğer adayların girişleri henüz doğrulanmadı.',
    'Use Visit to reach a location in game. Other candidates are still untested.'],
  workshop:['3D incele ↗','Explore 3D ↗'],
  demo:['Etkileşimli önizleme','Interactive preview'],
  pending:['Giriş belirsiz','Entry unknown'],
  library:['Yapılar','Buildings'], mine:['Seçtiklerim','My picks'], play:['Oyna','Play'],
  filter:['Kütüphane','Library'], archive:['Arşiv','Archive'], map:['Haritadaki modeller','Map assets'],
  live:['Oyunda gez','Visit in game'], unity:['Unity paketleri','Unity packages'], glb:['Sketchfab','Sketchfab'],
  design:['İç tasarım','Interior design'], saved:['Seçtiklerim','My picks'],
  all:['Tümü','All'], city:['Şehir','City'], rural:['Köy ve orman','Village & forest'],
  rooms:['İç ve yer altı alanları','Interiors & underground'], props:['Kapı ve eşya','Doors & props'],
  inside:['Girilebilir yapı','Enterable building'], stairs:['Merdiven','Staircase'], room:['İç alan','Interior'],
  kit:['Modüler set','Modular kit'], prop:['Eşya','Prop'], enterable:['Yapımcıya göre girilebilir','Creator reports entry'],
  interior:['Yalnız iç mekân görünüyor','Interior visible only'],
  script:['Hazır betik','Includes script'], parts:['Hareketli parçalar','Movable parts'], clip:['Animasyon','Animation'],
  static:['Etkileşim belirtilmemiş','Interaction unspecified'], unknown:['Doğrulanmadı','Unverified'],
  door:['E · Kapı','E · Door'], loot:['E · Sandık','E · Chest'], hatch:['E · Kapak','E · Hatch'],
  walk:['Geçiş','Passage'], any:['Tüm etkileşimler','All interactions'], photo:['İç fotoğraflar','Interior photos'],
  sort:['Varsayılan sıra','Default order'], size:['Küçük paketler önce','Smallest download'], faces:['Az üçgen önce','Fewest triangles'],
  reset:['Sıfırla','Reset'], empty:['Bu görünümde sonuç yok.','No matches in this view.'],
  credit:['Önizlemeler ilgili yapımcılara aittir. MB indirme boyutudur. Bellek ve kare hızı Unity’de ölçülmelidir.',
    'Previews belong to their creators. MB indicates download size. Measure memory and frame rate in Unity.'],
  download:['İndir','Export'], copy:['Kodları kopyala','Copy codes'], copied:['Kopyalandı','Copied'],
  visit:['Oyunda aç ↗','Visit ↗'], source:['Kaynak ↗','Source ↗'], add:['Seç','Select'], remove:['Kaldır','Remove'],
  liveHelp:['Karttan oyuna geç. CT kodları farklı cepheleri gösterir. Aynı plan numarasını taşıyan evlerin iç düzeni ortaktır.',
    'Open a location from its card. CT codes identify facades. Matching plan numbers share an interior layout.'],
  archiveHelp:['Önceki adaylar. Oyunda girişleri denenmedi.','Earlier candidates. Entry has not been tested in game.'],
  designHelp:['Önerilen düzenler. + ile bütün parçaları seç veya fotoğrafa dokunup tek tek incele.',
    'Suggested layouts. Select the whole set with + or open a photo to inspect individual pieces.'],
  newHelp:['Ücretsiz adaylar. Bilgiler yapımcıdan. Unity 6000.7.1f1 · Built-in projemizde henüz denenmedi. URP paketleri malzeme dönüşümü gerektirebilir.',
    'Free candidates based on creator descriptions. Untested in our Unity 6000.7.1f1 Built-in project. URP materials may need conversion.'],
  savedHelp:['Seçimler bu tarayıcıda saklanır. Kodları kopyalayıp paylaşabilirsin.','Picks stay in this browser. Copy the codes to share them.']
};
const label = key => t(labels[key]);
const views = ['live','unity','glb','design','real','archive'];
const groups = ['all','city','rural','rooms','props'];
let view = [...views, 'saved'].includes(params.get('view')) ? params.get('view') : 'live';
let group = groups.includes(params.get('group')) ? params.get('group') : 'all';
const key = 'sonnobet.buildings.v1';
const picks = new Set(JSON.parse(localStorage.getItem(key) || '[]'));
const find = code => models.find(m => m.code === code);
const items = m => m.items || [m.code];
const selected = m => items(m).every(code => picks.has(code));
const rows = v => v === 'design' ? designs : models.filter(m => v === 'saved' ? selected(m) : m.view === v || (v === 'live' && ['RW01','RE02'].includes(m.code)));
function node(tag, value, className) {
  const el = document.createElement(tag);
  if (value) el.textContent = value;
  if (className) el.className = className;
  return el;
}
function button(text, action, pressed, cls) {
  const b = node('button', text, cls);
  b.onclick = action;
  if (pressed !== undefined) b.setAttribute('aria-pressed', pressed);
  return b;
}
function image(src, title) {
  const img = node('img');
  img.alt = title;
  img.loading = 'lazy';
  img.src = src;
  return img;
}
function link(m) {
  const a = node('a', label(m.workshop ? 'workshop' : m.visit ? 'visit' : 'source'));
  a.href = m.workshop ? './?workshop&lang=' + (en ? 'en' : 'tr') : m.visit ? './?' + m.visit : m.url;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}
function toggle(m) {
  const remove = selected(m);
  for (const code of items(m)) remove ? picks.delete(code) : picks.add(code);
  localStorage.setItem(key, JSON.stringify([...picks]));
  render();
}
function description(m) {
  if (m.note) return t(m.note);
  if (m.plan) {
    const plan = [null, ['Verandalı ev','Porch home'], ['Aile evi','Family home'], ['İkiz ev','Twin home'],
      ['3 kat · 6 daire','3 floors · 6 flats'], ['3 kat · 9 daire','3 floors · 9 flats'],
      ['Küçük ev','Tiny house'], ['Ekonomik ev','Budget home'], ['Pansiyon','Boarding house'],
      ['4 kat · 8 daire','4 floors · 8 flats'], ['5 kat · 15 daire','5 floors · 15 flats']];
    return 'Plan ' + String(m.plan).padStart(2, '0') + ' · ' + t(plan[m.plan]);
  }
  return ({
    F1:t(['İç merdivenle G7 üst katına çık.','Take the indoor stairs up to G7.']),
    F5:t(['Dış merdiveni kullan.','Use the outdoor staircase.']),
    G7:t(['F1 çiftlik evinin üst katı.','Upper floor of farmhouse F1.']),
    PD02:t(['PS08 karakolunun içindeki sorgu odası.','Interview room inside PS08.']),
    Y1:t(['Yer altı sığınağı. Kapağı E ile aç.','Underground bunker. Press E to open the hatch.'])
  })[m.code] || label(m.group);
}
function facts(m) {
  const pipelines = { standard:'Built-in', lightweight:'URP', hd:'HDRP', custom:'Custom' };
  return [
    m.size && (m.size / 1e6).toFixed(1) + ' MB',
    m.faces && m.faces.toLocaleString(en ? 'en-US' : 'tr-TR') + (en ? ' triangles' : ' üçgen'),
    m.texture && m.texture + ' px',
    m.pipeline?.map(k => pipelines[k] || k).join(' / '),
    m.likes && m.view === 'real' && '♥ ' + m.likes,
    m.rating && '★ ' + m.rating + ' (' + m.reviews + ')'
  ].filter(Boolean).join(' · ');
}
function detail(m) {
  const viewer = node('div', '', 'viewer');
  const thumbs = node('div', '', 'thumbs');
  const photos = m.items ? m.items.map(c => find(c).cover) : [m.cover, m.interior, ...m.images || []].filter(Boolean);
  function show(index) {
    viewer.replaceChildren(image(photos[index], t(m.title)));
    [...thumbs.children].forEach((b,i) => b.setAttribute('aria-pressed', i === index));
  }
  if (photos.length > 1) photos.forEach((src, i) => {
    const b = button('', () => show(i));
    b.append(image(src, m.items?.[i] || t(m.title) + ' ' + (i + 1)));
    thumbs.append(b);
  });
  show($('interaction').value === 'photo' && m.interior ? 1 : 0);
  const info = node('div', '', 'detail');
  info.append(node('h3', m.code + ' · ' + t(m.title)),
    node('p', [m.author, m.license, m.version && 'Unity ' + m.version, facts(m)].filter(Boolean).join(' · '), 'facts'),
    node('p', description(m)));
  if (m.plan) {
    const related = models.filter(other => other.plan === m.plan && other !== m);
    if (related.length) info.append(node('p', (en ? 'Same layout · ' : 'Aynı plan · ') + related.map(other => other.code).join(' / ')));
  }
  if (m.source && !m.visit) info.append(node('p', label('newHelp')));
  const actions = node('div', '', 'actions');
  if (m.items) {
    for (const c of m.items) actions.append(button(c, () => detail(find(c))));
  } else {
    if (m.visit || m.url || m.workshop) actions.append(link(m));
    if (m.workshop) actions.append(link({ visit:m.visit }));
    if (m.visit && m.url) actions.append(link({ url:m.url }));
    if (m.url?.startsWith('https://sketchfab.com/')) actions.append(button('3D', () => {
      const frame = node('iframe');
      frame.title = t(m.title);
      frame.src = 'https://sketchfab.com/models/' + m.url.slice(-32) + '/embed?autostart=1';
      frame.allowFullscreen = true;
      viewer.replaceChildren(frame);
    }));
  }
  actions.append(button(label(selected(m) ? 'remove' : 'add'), () => {
    toggle(m);
    $('dialog').close();
  }, undefined, 'primary'));
  info.append(actions);
  $('content').replaceChildren(viewer, thumbs, info);
  $('dialog').showModal();
  $('dialog').scrollTop = 0;
}
function card(m) {
  const el = node('article', '', selected(m) ? 'selected' : '');
  el.id = m.code;
  const cover = button('', () => detail(m), undefined, 'cover');
  cover.append(image($('interaction').value === 'photo' ? m.interior : m.cover, t(m.title)), node('span', m.code, 'code'));
  if (m.interior) cover.append(node('span', en ? 'Interior' : 'İç görünüm', 'zoom'));
  const pick = button(selected(m) ? '✓' : '+', () => toggle(m), selected(m), 'pick');
  pick.title = label(selected(m) ? 'remove' : 'add') + ' ' + items(m).join(' + ');
  const body = node('div', '', 'caption');
  body.append(button(t(m.title), () => detail(m)));
  if (m.author) body.append(node('span', m.author, 'byline'));
  const tags = node('div');
  if (m.items) tags.append(node('span', m.items.join(' + '), 'access scene'));
  else tags.append(node('span', label(m.entry), 'access ' + (m.visit ? 'tested' : 'scene')),
    node('span', label(m.motion), 'access ' + (['script','door','loot','hatch'].includes(m.motion) ? 'door' : '')));
  body.append(tags, node('p', description(m)));
  const meta = node('div', facts(m), 'meta');
  if (m.visit || m.url || m.workshop) meta.append(link(m.workshop ? { visit:m.visit } : m));
  body.append(meta);
  el.append(cover, pick, body);
  return el;
}
function switchView(next) {
  view = next;
  group = 'all';
  $('query').value = '';
  $('sort').value = 'sort';
  $('interaction').value = 'any';
  render();
}
function options(id, keys) {
  const el = $(id);
  const value = el.options.length ? el.value : params.get(id);
  el.replaceChildren(...keys.map(k => new Option(label(k), k)));
  if (keys.includes(value)) el.value = value;
}
function render() {
  document.documentElement.lang = en ? 'en' : 'tr';
  document.querySelectorAll('[data-i]').forEach(el => el.textContent = label(el.dataset.i));
  $('interaction').setAttribute('aria-label', label('any'));
  $('sort').setAttribute('aria-label', label('sort'));
  $('lang').textContent = en ? 'TR' : 'EN';
  $('query').placeholder = en ? 'Search name or code' : 'İsim veya kod ara';
  $('heading').textContent = label(view);
  $('help').textContent = label(['unity','glb'].includes(view) ? 'newHelp' : view + 'Help');
  $('selection').setAttribute('aria-pressed', view === 'saved');
  $('library').setAttribute('aria-pressed', view !== 'saved');
  $('categories').replaceChildren(...views.map(v => {
    const b = button(label(v), () => switchView(v), view === v);
    b.append(node('small', String(rows(v).length)));
    return b;
  }));
  const data = rows(view);
  const byGroup = g => data.filter(m => g === 'all' || g === m.group);
  $('access').replaceChildren(...groups.filter(g => byGroup(g).length || g === group).map(g => {
    const b = button(label(g), () => { group = g; render(); }, group === g);
    b.append(node('small', String(byGroup(g).length)));
    return b;
  }));
  const filters = new Set(['any']);
  for (const m of data) {
    if (m.interior) filters.add('photo');
    if (m.entry) filters.add(m.entry);
    if (m.motion) filters.add(m.motion);
  }
  options('interaction', [...filters]);
  $('interaction').hidden = filters.size === 1;
  options('sort', ['sort', 'size', 'faces']);
  $('sort').hidden = !data.some(m => m.faces || m.size);
  const filter = $('interaction').value;
  const query = $('query').value.trim().toLowerCase();
  const visible = byGroup(group).filter(m => (filter === 'any' || filter === m.motion || filter === m.entry ||
    (filter === 'photo' && m.interior)) && [m.code, t(m.title), m.author, description(m), facts(m), m.items].join(' ').toLowerCase().includes(query));
  const sort = $('sort').value;
  if (sort !== 'sort') visible.sort((a,b) => (a[sort] ?? Infinity) - (b[sort] ?? Infinity));
  $('gallery').replaceChildren(...visible.map(card));
  $('empty').hidden = !!visible.length;
  $('count').textContent = visible.length + ' / ' + data.length;
  $('counter').textContent = picks.size;
  $('stack').replaceChildren(...[...picks].slice(-6).map(find).filter(Boolean).map(m => image(m.cover, m.code)));
  $('view').textContent = label('mine') + ' (' + picks.size + ')';
  $('download').disabled = $('copy').disabled = !picks.size;
  const url = new URLSearchParams({ view, group, lang:document.documentElement.lang });
  if (filter !== 'any') url.set('interaction', filter);
  if (sort !== 'sort') url.set('sort', sort);
  history.replaceState(null, '', '?' + url);
}
$('library').onclick = () => switchView('live');
$('selection').onclick = $('view').onclick = () => switchView('saved');
$('lang').onclick = () => { en = !en; render(); };
$('interaction').onchange = $('sort').onchange = $('query').oninput = render;
$('reset').onclick = () => switchView(view);
$('dialog').onclose = () => $('content').replaceChildren();
$('close').onclick = () => $('dialog').close();
$('copy').onclick = async () => {
  const codes = [...picks].join(' + ');
  try {
    await navigator.clipboard.writeText(codes);
    $('toast').textContent = label('copied');
    setTimeout(() => { $('toast').textContent = ''; }, 1800);
  } catch { prompt(label('copy'), codes); }
};
$('download').onclick = () => {
  const a = node('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify([...picks].map(find), null, 2)], { type:'application/json' }));
  a.download = 'buildings.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
render();
