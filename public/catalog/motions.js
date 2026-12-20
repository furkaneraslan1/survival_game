const $ = id => document.getElementById(id);
const packs = {
  Q1: ['Quaternius UAL 1', 'https://quaternius.com/packs/universalanimationlibrary.html'],
  Q2: ['Quaternius UAL 2', 'https://quaternius.com/packs/universalanimationlibrary2.html'],
  KI: ['KinemIQ', 'https://github.com/Kinemiq/free-game-animations'],
  KA: ['KayKit', 'https://kaylousberg.itch.io/kaykit-character-animations'],
};
const groups = {
  all: ['Tümü', 'All'], active: ['Oyunda', 'In game'], walk: ['Yürüyüş ve koşu', 'Locomotion'], fight: ['Yakın dövüş', 'Melee'],
  zombie: ['Zombi', 'Zombies'], hit: ['Darbe ve ölüm', 'Hits and death'],
  move: ['Zıplama ve kaçış', 'Jump and evade'], loot: ['Hayatta kalma', 'Survival'],
};
const words = {
  ...groups, title: ['Animasyonlar', 'Animations'], library: ['Koleksiyon', 'Collection'],
  prev: ['← Önceki', '← Previous'], next: ['Sonraki →', 'Next →'],
  best: ['★ Önerilen', '★ Suggested'], mine: ['Seçtiklerim', 'My picks'],
  copy: ['Kodları kopyala', 'Copy codes'], copied: ['Kopyalandı', 'Copied'],
  empty: ['Eşleşen hareket yok.', 'No matching motions.'], packs: ['Tüm paketler', 'All packs'],
  query: ['Kod veya hareket ara', 'Find code or motion'],
  add: ['+ Seç', '+ Select'], remove: ['✓ Seçildi', '✓ Selected'],
  loading: ['Yükleniyor…', 'Loading…'], error: ['Önizleme açılamadı.', 'Preview unavailable.'],
  pose: ['Manken önizlemesi. Oyuncu iskeletine uyarlama gerekir.', 'Mannequin preview. Requires retargeting to the player rig.'],
  gear: ['Silahsız manken önizlemesi. Tutuş ve vuruş anı oyunda ayrıca ayarlanır.', 'Unarmed preview. Grip and impact timing need in-game alignment.'],
  infected: ['Manken önizlemesi. Zombi iskeletine uyarlama gerekir.', 'Mannequin preview. Requires retargeting to the infected rig.'],
  play: ['Oynat', 'Play'], pause: ['Durdur', 'Pause'], speed: ['Hız', 'Speed'], seek: ['Kare', 'Frame'],
  lost: ['Seçimler bu oturumda kalacak.', 'Selections will last for this session.'],
};

const [clips, selection] = await Promise.all(['motions/clips', 'selection'].map(name =>
  fetch('./catalog/' + name + '.json').then(response => response.json())));
const storage = 'son-nobet.animations.v1';
let saved;
try { saved = JSON.parse(localStorage.getItem(storage)); } catch {}
const selected = new Set(clips.filter(m => saved?.codes?.includes(m.code)).map(m => m.code));
let lang = saved?.lang === 1 ? 1 : 0;
const t = key => words[key][lang];
const url = new URL(location.href);
let group = url.searchParams.get('group');
if (!Object.hasOwn(groups, group)) group = 'all';
let best = url.searchParams.has('best'), mine = false, visible = [];
let current, sheet, elapsed = 0, lastFrame = -1;
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('frame');
const ctx = canvas.getContext('2d');

// A single eight-column sheet drives the player. List cards only load stills.
function draw() {
  if (!sheet) return;
  const frame = Math.min(current.count - 1, Math.floor(elapsed * current.count / current.duration));
  if (lastFrame === frame) return;
  lastFrame = frame;
  $('seek').value = frame;
  ctx.drawImage(sheet, frame % 8 * 384, Math.floor(frame / 8) * 320, 384, 320, 0, 0, 384, 320);
}
let lastTime = performance.now();
function tick(now) {
  if (sheet && !paused && !document.hidden) {
    elapsed = (elapsed + Math.min(now - lastTime, 100) * Number($('speed').value) / 1000) % current.duration;
    draw();
  }
  lastTime = now;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

function save() {
  try { localStorage.setItem(storage, JSON.stringify({ codes: [...selected], lang })); }
  catch { $('picked').textContent = t('lost'); }
}
function describe() {
  $('toggle').textContent = paused ? '▶' : 'Ⅱ';
  $('toggle').setAttribute('aria-label', t(paused ? 'play' : 'pause'));
  $('prev').disabled = $('next').disabled = visible.length < 2;
  if (!current) return;
  const { code, pack, title, duration, clips, group } = current;
  $('title').textContent = title[lang];
  $('code').textContent = code;
  $('duration').textContent = duration.toFixed(2) + (lang ? ' s' : ' sn');
  $('source').textContent = packs[pack][0] + ' · CC0 ↗';
  $('source').href = packs[pack][1];
  $('original').textContent = clips.join(' + ');
  $('hint').textContent = t(group === 'fight' || clips[0] === 'TreeChopping_Loop' ? 'gear' : group === 'zombie' ? 'infected' : 'pose');
  $('select').textContent = t(selected.has(code) ? 'remove' : 'add');
  $('select').setAttribute('aria-pressed', selected.has(code));
}
async function openClip(m) {
  if (!m) return;
  $('row-' + current?.code)?.classList.remove('active');
  current = m;
  $('row-' + m.code)?.classList.add('active');
  url.searchParams.set('clip', m.code);
  history.replaceState(null, '', url);
  describe();
  sheet = null;
  lastFrame = -1;
  elapsed = 0;
  $('seek').max = m.count - 1;
  $('seek').value = 0;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  $('loading').textContent = t('loading');
  const img = new Image();
  img.src = './catalog/motions/' + m.code + '.webp';
  try {
    await img.decode();
    if (current !== m) return;
    sheet = img;
    $('loading').textContent = '';
    draw();
  } catch {
    if (current === m) $('loading').textContent = t('error');
  }
}
function toggle(code) {
  if (selected.has(code)) selected.delete(code);
  else selected.add(code);
  render();
  save();
}
function node(tag, text, cls) {
  const el = document.createElement(tag);
  el.textContent = text || '';
  if (cls) el.className = cls;
  return el;
}
function card(m) {
  const row = node('article');
  row.id = 'row-' + m.code;
  row.classList.toggle('active', current === m);
  const preview = node('button', '', 'preview');
  const img = new Image();
  img.loading = 'lazy';
  img.alt = '';
  img.src = './catalog/motions/' + m.code + '-still.webp';
  const info = node('span', m.title[lang]);
  info.prepend(node('b', m.code + (m.pick ? ' ★' : '')));
  info.append(node('small', packs[m.pack][0]));
  preview.append(img, info);
  preview.onclick = () => openClip(m);
  const chosen = selected.has(m.code);
  const pick = node('button', chosen ? '✓' : '+', 'choice');
  pick.setAttribute('aria-pressed', chosen);
  pick.setAttribute('aria-label', t(chosen ? 'remove' : 'add') + ' ' + m.code);
  pick.onclick = () => toggle(m.code);
  row.append(preview, pick);
  return row;
}
function render() {
  const query = $('query').value.trim().toLocaleLowerCase(lang ? 'en' : 'tr');
  const pack = $('pack').value;
  visible = clips.filter(m => (!mine || selected.has(m.code)) && (!best || m.pick) &&
    (group === 'all' || m.group === group || (group === 'active' && selection.includes(m.code))) && (!pack || m.pack === pack) &&
    [m.code, ...m.title, ...m.clips].join(' ').toLocaleLowerCase(lang ? 'en' : 'tr').includes(query));
  $('results').replaceChildren(...visible.map(card));
  $('count').textContent = visible.length;
  $('empty').hidden = !!visible.length;
  $('mine').textContent = t('mine') + ' (' + selected.size + ')';
  $('mine').setAttribute('aria-pressed', mine);
  $('best').setAttribute('aria-pressed', best);
  if (best) url.searchParams.set('best', '1');
  else url.searchParams.delete('best');
  history.replaceState(null, '', url);
  $('picked').textContent = [...selected].join(' + ');
  $('copy').disabled = !selected.size;
  $('copy').textContent = t('copy');
  for (const b of $('groups').children) b.setAttribute('aria-pressed', b.dataset.group === group);
  const linked = visible.find(m => m.code === url.searchParams.get('clip'));
  $('player').hidden = !visible.length;
  if (!visible.length) sheet = current = null;
  if (visible.length && !visible.includes(current)) openClip(linked || visible[0]);
  else describe();
}
function browse(id, review = false) {
  group = id;
  mine = review;
  best = false;
  $('pack').value = $('query').value = '';
  url.search = '';
  url.searchParams.set('group', group);
  history.replaceState(null, '', url);
  render();
  window.scrollTo(0, 0);
}
function translate() {
  document.documentElement.lang = lang ? 'en' : 'tr';
  document.title = 'Son Nöbet · ' + t('title');
  $('lang').textContent = lang ? 'TR' : 'EN';
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  $('query').placeholder = t('query');
  for (const key of ['seek', 'speed']) $(key).setAttribute('aria-label', t(key));
  const pack = $('pack').value;
  $('pack').replaceChildren(new Option(t('packs'), ''), ...Object.entries(packs).map(([id, [name]]) => new Option(name, id)));
  $('pack').value = pack;
  $('groups').replaceChildren(...Object.keys(groups).map(id => {
    const btn = node('button', t(id));
    btn.dataset.group = id;
    btn.onclick = () => browse(id);
    return btn;
  }));
  render();
}
function step(direction) {
  const i = (visible.indexOf(current) + direction + visible.length) % visible.length;
  openClip(visible[i]);
  $('row-' + current.code).scrollIntoView({ block: 'nearest' });
}
$('toggle').onclick = () => { paused = !paused; describe(); };
$('seek').oninput = () => {
  paused = true;
  elapsed = (Number($('seek').value) + .01) * current.duration / current.count;
  draw();
  describe();
};
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('select').onclick = () => toggle(current.code);
$('reset').onclick = () => browse('all');
$('query').oninput = $('pack').onchange = render;
$('mine').onclick = () => browse('all', !mine);
$('best').onclick = () => { best = !best; render(); };
$('lang').onclick = () => { lang = 1 - lang; translate(); save(); };
$('copy').onclick = async () => {
  const codes = [...selected].join(' + ');
  try {
    await navigator.clipboard.writeText(codes);
    $('copy').textContent = t('copied');
    setTimeout(() => { $('copy').textContent = t('copy'); }, 1800);
  } catch { window.prompt(t('copy'), codes); }
};
translate();
