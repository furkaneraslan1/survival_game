import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { studies, buildStudy } from './station-studies.js';
import './station-picker.css';

document.title = 'Last Watch / Station studies';
document.body.className = 'station-picker';
document.body.innerHTML = `
  <header><strong>LAST WATCH</strong><span>ENVIRONMENT STUDIES &nbsp; / &nbsp; 06</span><a href="./">Back to game ↗</a></header>
  <main><section id="stage">
    <div id="camera-bar"></div><small>Drag to orbit &nbsp; · &nbsp; Scroll to zoom &nbsp; · &nbsp; Right-drag to pan</small>
  </section>
  <aside>
    <div class="caption"><b></b><h1></h1><p></p></div>
    <nav></nav>
    <button id="choose"></button>
    <div class="summary"><input readonly aria-label="Shortlist" placeholder="Your shortlist"><button id="copy">Copy</button></div>
  </aside></main>`;
const get = selector => document.querySelector(selector);
const stage = get('#stage'), nav = get('nav'), choose = get('#choose'), codes = get('input');
const renderer = new T.WebGLRenderer({ antialias: true });
stage.prepend(renderer.domElement);
renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
const camera = new T.PerspectiveCamera(50, 1, .042, 160);
const controls = new OrbitControls(camera, renderer.domElement);
controls.minDistance = .22;
controls.maxDistance = 46;
const storage = 'last-watch.station-shortlist';
const saved = new Set((localStorage.getItem(storage) || '').split(' ').filter(code => studies.some(([id]) => id === code)));
let current, study, angle, frame;
function draw() {
  if (!frame) frame = requestAnimationFrame(() => {
    frame = null;
    renderer.render(study.scene, camera);
  });
}
controls.addEventListener('change', draw);
function setAngle(i) {
  angle = i;
  const { eye, target, fov } = study.views[i];
  camera.position.fromArray(eye);
  controls.target.fromArray(target);
  camera.fov = Math.min(105, fov * Math.max(1, (1.38 / camera.aspect) ** .68));
  camera.updateProjectionMatrix();
  controls.update();
  [...get('#camera-bar').children].forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  draw();
}
function refresh() {
  const code = studies[current][0];
  choose.textContent = (saved.has(code) ? '✓  Shortlisted   ·   Remove ' : '+   Shortlist ') + code;
  choose.setAttribute('aria-pressed', saved.has(code));
  codes.value = [...saved].join(' + ');
  get('#copy').disabled = !saved.size;
  get('#copy').textContent = 'Copy';
  [...nav.querySelectorAll('button')].forEach((b, j) => {
    b.setAttribute('aria-pressed', j === current);
    b.classList.toggle('picked', saved.has(studies[j][0]));
  });
}
function select(i) {
  study?.dispose();
  study = buildStudy(i);
  current = i;
  const [code, title, info] = studies[i];
  get('.caption b').textContent = code + '   /   ' + (i < 3 ? 'POLICE' : 'UNDERGROUND');
  get('h1').textContent = title;
  get('p').textContent = info;
  get('#camera-bar').replaceChildren(...study.views.map(({ label }, j) => {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => setAngle(j);
    return button;
  }));
  renderer.toneMappingExposure = i < 3 ? 1.08 : 1.46;
  renderer.shadowMap.needsUpdate = true;
  setAngle(0);
  refresh();
  history.replaceState(null, '', '?stations=' + code);
}
choose.onclick = () => {
  const code = studies[current][0];
  if (saved.has(code)) saved.delete(code);
  else saved.add(code);
  localStorage.setItem(storage, [...saved].join(' '));
  refresh();
};
get('#copy').onclick = async () => {
  codes.select();
  try {
    await navigator.clipboard.writeText(codes.value);
    get('#copy').textContent = 'Copied';
  } catch {
    get('#copy').textContent = 'Ctrl+C';
  }
};
const images = import.meta.glob('./assets/studies/*.webp', { eager: true, query: '?url', import: 'default' });
studies.forEach(([code, name], i) => {
  if (i % 3 === 0) {
    const h = document.createElement('h2');
    h.textContent = i ? 'Metro stations' : 'Police stations';
    nav.append(h);
  }
  const button = document.createElement('button');
  button.innerHTML = '<img alt="" src="' + images['./assets/studies/' + code + '.webp'] + '"><span>' + code + '</span>';
  button.title = name;
  button.onclick = () => select(i);
  nav.append(button);
});
window.addEventListener('keydown', e => {
  if (e.target === codes) return;
  if (e.key === 'ArrowRight') select((current + 1) % studies.length);
  if (e.key === 'ArrowLeft') select((current + studies.length - 1) % studies.length);
});
function resize() {
  camera.aspect = stage.clientWidth / stage.clientHeight;
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  if (study) setAngle(angle);
}
resize();
new ResizeObserver(resize).observe(stage);
select(Math.max(0, studies.findIndex(([code]) => code === new URLSearchParams(location.search).get('stations'))));
