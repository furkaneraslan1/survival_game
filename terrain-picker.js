import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { designs } from './terrain-designs.js';
import { createLandscapeStudy } from './terrain-scene.js';
import './terrain-picker.css';

document.title = 'Last Watch · Landscape studies';
document.body.className = 'studies';
document.body.innerHTML = `
  <header><a href="./">← Last Watch</a><b>LANDSCAPE STUDIES</b><span>PREVIEW ONLY</span></header>
  <main>
    <section id="landscape"><div><small></small><h1></h1></div>
      <button id="wide">Wide view</button></section>
    <aside><h2>Choose a landscape</h2>
      <p>Pick one or more per category. Drag to orbit, scroll to zoom.</p>
      <nav></nav><div id="variants"></div>
      <label for="codes">YOUR PICKS</label>
      <div class="picks"><textarea rows="2" id="codes" readonly></textarea><button id="copy">Copy</button></div>
      <p>Choices stay in this browser. Visit the active design in the world.</p><a id="visit"></a>
    </aside>
  </main>`;
const $ = selector => document.querySelector(selector);
const stage = $('#landscape');
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.setPixelRatio(Math.min(1.4, devicePixelRatio));
stage.prepend(renderer.domElement);
const camera = new T.PerspectiveCamera(57, 1, .06, 135);
const controls = new OrbitControls(camera, renderer.domElement);
controls.minDistance = 1.8;
controls.maxDistance = 22;
controls.maxPolarAngle = Math.PI * .495;
controls.enablePan = false;
const { scene, apply, clock } = createLandscapeStudy();
const views = [
  [-4.1, 1.55, 6, -6.5, .23, -.5],
  [-1.1, 2.1, 10, -8, 5.5, -6],
  [.4, 1.78, 5, -.1, .44, 3.5],
  [5.1, 2.06, 9, 3.8, .72, -3],
  [3, 6.8, 14, -1.5, .2, -2],
];
const labels = ['WA', 'FR', 'SO', 'RD', 'WF'];
const code = (g, i) => labels[g] + '0' + (i + 1);
const query = new URLSearchParams(location.search);
const storage = 'last-watch-landscape';
let saved = '';
try { saved = localStorage.getItem(storage) || ''; } catch {}
const picks = designs.map((_, g) => new Set([0, 1, 2].filter(i => saved.includes(code(g, i)))));
const values = picks.map(set => [...set].at(-1) ?? 0);
const requested = query.get('designs') || '';
let group = Math.max(0, labels.indexOf(requested.slice(0, 2))), wide = false;
if (/^WF0[123]$/.test(requested)) values[group] = Number(requested.at(-1)) - 1;
const isFalls = () => labels[group] === 'WF';
let dirty = true;
controls.addEventListener('change', () => { dirty = true; });
function frame() {
  const [x, y, z, a, b, c] = isFalls()
    ? (wide ? [-2.7, 5.8, 12, -6, 2.3, -1] : [-5, 2.55, 8.4, -6.1, 2.75, -1])
    : views[wide ? 4 : group];
  controls.minAzimuthAngle = isFalls() ? -.78 : -Infinity;
  controls.maxAzimuthAngle = isFalls() ? .78 : Infinity;
  controls.minPolarAngle = isFalls() ? 1.12 : 0;
  controls.maxPolarAngle = isFalls() ? 1.7 : Math.PI * .495;
  controls.maxDistance = isFalls() ? 16 : 22;
  camera.position.set(x, y, z);
  controls.target.set(a, b, c);
  controls.update();
  dirty = true;
}
function resize() {
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  camera.aspect = stage.clientWidth / stage.clientHeight;
  camera.updateProjectionMatrix();
  dirty = true;
}
function render() {
  renderer.render(scene, camera);
  dirty = false;
}
function show() {
  apply(values, isFalls());
  renderer.shadowMap.needsUpdate = true;
  dirty = true;
  $('#codes').value = picks.flatMap((set, g) => [...set].map(i => code(g, i))).join(' + ');
  const active = code(group, values[group]);
  $('#visit').hidden = isFalls();
  $('.picks + p').textContent = isFalls() ? 'Preview only. Copy your picks to choose a waterfall.' :
    'Choices stay in this browser. Visit the active design in the world.';
  $('#visit').href = './?region=' + active;
  $('#visit').textContent = 'Visit ' + active + ' in game ↗';
  history.replaceState(null, '', '?designs=' + (isFalls() ? active : labels[group]));
  $('#codes').placeholder = 'No picks yet';
  $('#copy').disabled = !$('#codes').value;
  $('#copy').textContent = 'Copy';
  $('#wide').textContent = wide ? 'Detail view' : 'Wide view';
  $('small').textContent = wide && !isFalls() ? 'FULL LANDSCAPE' : designs[group][0].toUpperCase() + '   /   ' + code(group, values[group]);
  $('h1').textContent = wide && !isFalls() ? 'River valley' : designs[group][1 + values[group]];
  document.querySelectorAll('nav button').forEach((el, i) => {
    el.setAttribute('aria-pressed', group === i);
    el.textContent = designs[i][0] + (picks[i].size ? ' ✓' : '');
  });
  document.querySelectorAll('#variants button').forEach((el, i) => el.setAttribute('aria-pressed', picks[group].has(i)));
}
function browse(g) {
  group = g;
  wide = false;
  frame();
  $('#variants').replaceChildren();
  // Render miniature comparisons with the same light and surrounding choices.
  renderer.setSize(272, 154, false);
  camera.aspect = 272 / 154;
  camera.updateProjectionMatrix();
  designs[group].slice(1).forEach((name, i) => {
    const sample = values.slice();
    sample[g] = i;
    apply(sample, isFalls());
    renderer.shadowMap.needsUpdate = true;
    render();
    const button = document.createElement('button');
    const image = document.createElement('canvas');
    image.width = 272;
    image.height = 154;
    image.getContext('2d').drawImage(renderer.domElement, 0, 0, 272, 154);
    button.innerHTML = '<span><b>' + code(g, i) + '</b>' + name + '</span>';
    button.prepend(image);
    button.onclick = () => {
      if (picks[g].has(i)) picks[g].delete(i);
      else picks[g].add(i);
      values[g] = [...picks[g]].at(-1) ?? i;
      show();
      try { localStorage.setItem(storage, $('#codes').value); } catch {}
    };
    $('#variants').append(button);
  });
  resize();
  show();

}
designs.forEach((_, i) => {
  const tab = document.createElement('button');
  tab.onclick = () => browse(i);
  $('nav').append(tab);
});
$('#wide').onclick = () => { wide = !wide; frame(); show(); };
$('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('#codes').value);
    $('#copy').textContent = 'Copied';
  } catch { $('#codes').select(); }
};
browse(group);
new ResizeObserver(resize).observe(stage);
let last = 0;
renderer.setAnimationLoop(time => {
  if (!dirty && ((!wide && group !== 0 && !isFalls()) || time - last < 50)) return;
  clock.value = time / 4200;
  render();
  last = time;
});
