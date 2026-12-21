import * as T from 'three';
import { createSky } from './county-sky.js';
import { createCounty } from './county-world.js';
import { heightAt, clamp, meshHeight } from './county-land.mjs';
import { landmarks, legs } from './atlas/geography.mjs';
import { countyChart } from './county-chart.js';
import './county.css';

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(63, innerWidth / innerHeight, 0.16, 1700);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.09;
const sky = createSky(scene, renderer);
const { stream, ground, nature, sites, parts } = createCounty(scene);
document.title = 'Blackwood County • Last Watch';
document.body.className = 'survey';
const canvas = renderer.domElement;
canvas.id = 'county-view';
const panel = document.createElement('main');
panel.id = 'survey';
panel.innerHTML = `
 <div class="register"><div class="eyeline">Blackwood County &nbsp; / &nbsp; 3D</div>
 <select id="jump" aria-label="Visit a place"></select><div id="coords3d"></div>
 <button id="tour"></button></div>
 <div id="bearing"></div>
 <div class="sundial">
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="5"/><path d="M12 1V5M12 19V23M1 12H5M19 12H23M4 4L7 7M17 17L20 20M4 20L7 17M17 7L20 4"/></svg>
 <span id="sun-time"></span>
 <input id="daylight" type="range" min="0" max="1439" step="1" aria-label="Time of day" />
 <button id="cycle" title="Pause daylight" aria-label="Pause daylight">Ⅱ</button>
 <a href="?story">Play story ↗</a></div>
 <div class="minipanel"><canvas id="region" width="640" height="640" title="Click to fly here"></canvas>
 <button id="expand"><span>County map</span><b>M &nbsp; ⤢</b></button></div>
 <div class="guide"><span><b>W A S D</b> Fly</span><span><b>Drag</b> Look</span><span><b>Q / E</b> Down / up</span><span><b>Shift</b> Fast</span><span><b>H</b> Hide</span></div>
 <div id="pad">${[
   ['q', '−'],
   ['w', '↑'],
   ['e', '+'],
   ['a', '←'],
   ['s', '↓'],
   ['d', '→'],
 ]
   .map(([key, title]) => '<button data-motion="' + key + '">' + title + '</button>')
   .join('')}</div>
 <div id="streaming" hidden></div>
 <div id="veil"><div class="eyeline">Last Watch &nbsp; / &nbsp; Field survey</div>
 <strong>Blackwood County</strong><progress id="loading-county" max="1" value="0"></progress></div>`;
document.body.replaceChildren(canvas, panel);
const $ = (id) => document.getElementById(id);
const jump = $('jump'),
  dial = $('daylight'),
  region = $('region');
const destinations = [
  ...landmarks.map(({ id, name, x, z }, i) => ({
    id,
    name,
    x: x + [0, 0, 35, 6, 0][i],
    z: z + [38, 45, 12, 38, 38][i],
    heading: i === 2 ? -1.26 : 0,
    altitude: [8, 17, 13, 13, 13][i],
    pitch: [-0.06, -0.27, -0.16, -0.16, -0.16][i],
  })),
  { id: 'lake', name: 'Lake Orra', x: -2205, z: -1064, heading: -1.01, altitude: 12, pitch: -0.15 },
  {
    id: 'ward',
    name: 'Inside Ward 03',
    x: landmarks[0].x,
    z: landmarks[0].z - 50.5,
    heading: Math.PI,
    altitude: 1.75,
    pitch: -0.105,
  },
  {
    id: 'imaging',
    name: 'CT imaging',
    x: landmarks[0].x - 12.4,
    z: landmarks[0].z - 29.5,
    heading: -Math.PI / 2,
    altitude: 1.72,
    pitch: -0.085,
  },
  { id: 'forest', name: 'Blackpine Forest', x: -968, z: -706, heading: 0.86, altitude: 22, pitch: -0.3 },
  { id: 'farms', name: 'Lowland Farms', x: -715, z: 1350, heading: 1.04, altitude: 9, pitch: -0.12 },
  { id: 'pass', name: 'Crown Ridge', x: 1163, z: -2108, heading: -0.76, altitude: 54, pitch: -0.25 },
  { id: 'docks', name: 'East Coast', x: 2680, z: -470, heading: 1.03, altitude: 26, pitch: -0.28 },
];
for (const { id, name } of destinations) jump.add(new Option(name, id));
jump.add(new Option('Free flight', 'custom'));
const p = camera.position;
// Fly over the traced road at survey height. Catmull-Rom interpolation eases
// the camera through corners without changing the route on the ground.
let tour;
const fly = $('tour');
function tourButton() {
  const i = jump.selectedIndex;
  fly.hidden = !tour && !legs[i];
  fly.textContent = tour ? '■  Stop flight' : legs[i] ? '▷  Fly to ' + landmarks[i + 1].name : '';
}
function stopTour() {
  if (!tour) return;
  tour = null;
  jump.value = 'custom';
  tourButton();
}
fly.onclick = () => {
  if (tour) {
    stopTour();
    return;
  }
  const index = jump.selectedIndex;
  if (!legs[index]) return;
  const curve = new T.CatmullRomCurve3(legs[index].map(([x, z]) => new T.Vector3(x, 0, z)));
  curve.arcLengthDivisions = legs[index].length * 20;
  tour = { curve, index, length: curve.getLength(), distance: 0 };
  keys.clear();
  tourButton();
  fly.blur();
};
function followRoad(dt) {
  const { curve, length, index } = tour;
  tour.distance += dt * (keys.has('shift') ? 160 : 38);
  if (tour.distance >= length) {
    teleport(destinations[index + 1]);
    return;
  }
  const t = tour.distance / length;
  const at = curve.getPointAt(t),
    ahead = curve.getPointAt(Math.min(1, t + 44 / length));
  p.x = at.x;
  p.z = at.z;
  const desired = Math.atan2(ahead.x - at.x, at.z - ahead.z);
  const turn = desired - yaw;
  yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-4 * dt));
  pitch = T.MathUtils.damp(pitch, -0.43, 3, dt);
  altitude = 48;
  p.y = T.MathUtils.damp(p.y, Math.max(0, heightAt(p.x, p.z)) + altitude, 3, dt);
  camera.rotation.set(pitch, -yaw, 0, 'YXZ');
}
let yaw = 0,
  pitch = 0,
  altitude = 10;
const keys = new Set();
function teleport({ x, z, heading = 0, pitch: angle = -0.32, altitude: h = 56, id = 'custom' }) {
  tour = null;
  yaw = heading;
  pitch = angle;
  altitude = h;
  p.set(clamp(x, -3000, 3000), 0, clamp(z, -3000, 3000));
  p.y = Math.max(0, meshHeight(p.x, p.z)) + altitude;
  jump.value = id;
  keys.clear();
  tourButton();
  stream.seek(p.x, p.z);
  $('veil').hidden = false;
}
const params = new URLSearchParams(location.search);
teleport(destinations.find((q) => q.id === params.get('place')) || destinations[0]);
jump.onchange = () => {
  const stop = destinations.find((q) => q.id === jump.value);
  if (stop) teleport(stop);
  else {
    stopTour();
    tourButton();
  }
  jump.blur();
};
let hour = params.has('hour') ? clamp(Number(params.get('hour')) || 0, 0, 23.99) : 6.4;
let running = !params.has('hour');
function clockButton() {
  const b = $('cycle');
  b.textContent = running ? 'Ⅱ' : '▶';
  b.title = running ? 'Pause daylight' : 'Resume daylight';
  b.setAttribute('aria-label', b.title);
}
clockButton();
$('cycle').onclick = () => {
  running = !running;
  clockButton();
};
dial.oninput = () => {
  hour = Number(dial.value) / 60;
  running = false;
  clockButton();
};
const mapContext = region.getContext('2d');
const base = countyChart();
const screen = (v) => 320 + (v * 640) / 6000;
function drawMap() {
  const c = mapContext;
  c.drawImage(base, 0, 0);
  const expanded = region.parentElement.classList.contains('expanded');
  for (const [i, l] of landmarks.entries()) {
    const x = screen(l.x),
      z = screen(l.z);
    c.beginPath();
    c.arc(x, z, expanded ? 9 : 14, 0, Math.PI * 2);
    c.fillStyle = i ? '#b2ffd0' : '#ffb061';
    c.fill();
    c.strokeStyle = '#132927';
    c.lineWidth = 4;
    c.stroke();
    if (expanded) {
      const x0 = x + (x > 420 ? -16 : 16);
      c.textAlign = x > 420 ? 'right' : 'left';
      c.font = 'bold 17px Segoe UI';
      c.strokeText(l.name, x0, z + 6);
      c.fillStyle = '#ffefd6';
      c.fillText(l.name, x0, z + 6);
    }
  }
  c.save();
  c.translate(screen(p.x), screen(p.z));
  c.rotate(yaw);
  const k = expanded ? 0.69 : 1;
  c.scale(k, k);
  c.beginPath();
  c.moveTo(0, -29);
  c.lineTo(18, 20);
  c.lineTo(0, 11);
  c.lineTo(-18, 20);
  c.closePath();
  c.fillStyle = 'white';
  c.strokeStyle = '#142328';
  c.lineWidth = 6;
  c.stroke();
  c.fill();
  c.restore();
}
function expand() {
  const large = region.parentElement.classList.toggle('expanded');
  $('expand').firstElementChild.textContent = large ? 'Click to travel' : 'County map';
  drawMap();
}
$('expand').onclick = expand;
region.onclick = (e) => {
  const rect = region.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width - 0.5) * 6000,
    z = ((e.clientY - rect.top) / rect.height - 0.5) * 6000;
  const place = landmarks.find((t) => Math.hypot(t.x - x, t.z - z) < (6000 * 14) / rect.width);
  teleport(destinations.find((q) => q.id === place?.id) || { x, z });
  if (region.parentElement.classList.contains('expanded')) expand();
};

let dragged;
canvas.onpointerdown = (e) => {
  stopTour();
  canvas.setPointerCapture(e.pointerId);
  dragged = { x: e.clientX, y: e.clientY, id: e.pointerId };
};
canvas.onpointermove = (e) => {
  if (dragged?.id !== e.pointerId) return;
  yaw -= (e.clientX - dragged.x) * 0.004;
  pitch = clamp(pitch + (e.clientY - dragged.y) * 0.004, -1.54, 1.36);
  dragged.x = e.clientX;
  dragged.y = e.clientY;
};
canvas.onlostpointercapture = () => (dragged = null);
canvas.onwheel = (e) => {
  e.preventDefault();
  stopTour();
  altitude = clamp(altitude * Math.exp(e.deltaY * 0.0018), 1.68, 260);
};
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.target === jump) return;
  const key = e.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'q', 'e', 'escape'].includes(key)) stopTour();
  keys.add(key);
  if (e.repeat) return;
  if (key === 'm') expand();
  if (key === 'h') panel.hidden = !panel.hidden;
  if (key === 'escape') panel.hidden = false;
  if (key >= '1' && key <= '5' && key.length === 1) teleport(destinations[Number(key) - 1]);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());
for (const button of panel.querySelectorAll('[data-motion]')) {
  button.onpointerdown = (e) => {
    stopTour();
    button.setPointerCapture(e.pointerId);
    keys.add(button.dataset.motion);
  };
  button.onlostpointercapture = () => keys.delete(button.dataset.motion);
}
const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
function navigate(dt) {
  if (tour) {
    followRoad(dt);
    return;
  }
  const forward = axis('w', 's'),
    side = axis('d', 'a');
  const speed = keys.has('shift') ? 92 : clamp(altitude * 0.7 + 5, 6, 36);
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  const delta = (speed * dt) / Math.max(1, Math.hypot(forward, side));
  p.x = clamp(p.x + delta * (side * c + forward * s), -3000, 3000);
  p.z = clamp(p.z + delta * (side * s - forward * c), -3000, 3000);
  altitude = clamp(altitude + axis('e', 'q') * dt * speed, 1.68, 260);
  const base = Math.max(0, meshHeight(p.x, p.z));
  p.y = Math.max(base + 1.68, T.MathUtils.damp(p.y, base + altitude, 9, dt));
  camera.rotation.set(pitch, -yaw, 0, 'YXZ');
  if (jump.value !== 'custom') {
    const site = destinations.find((d) => d.id === jump.value);
    if (Math.hypot(site.x - p.x, site.z - p.z) > 75) {
      jump.value = 'custom';
      tourButton();
    }
  }
}
const pad = (n) => String(n).padStart(2, '0');
function hud() {
  const degrees = ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360;
  $('bearing').textContent =
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(degrees / 45) % 8] +
    '  ' +
    String(degrees).padStart(3, '0') +
    '°';
  $('coords3d').textContent =
    'X ' + Math.round(p.x) + '   Z ' + Math.round(p.z) + '   ↑ ' + Math.round(p.y) + ' m';
  $('sun-time').textContent = pad(Math.floor(hour)) + ':' + pad(Math.floor(hour * 60) % 60);
  if (dial.valueAsNumber !== Math.floor(hour * 60)) dial.value = Math.floor(hour * 60);
  drawMap();
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio, Math.sqrt(2073600 / (innerWidth * innerHeight))));
  renderer.setSize(innerWidth, innerHeight, false);
}
resize();
window.addEventListener('resize', resize);
let last = 0,
  lastHud = -1000,
  elapsed = 0;
function frame(now) {
  const dt = Math.min(0.09, (now - last) * 0.001);
  last = now;
  if (document.hidden) return;
  elapsed += dt;
  if (running) hour = (hour + dt / 60) % 24;
  navigate(dt);
  stream.seek(p.x, p.z);
  stream.pump($('veil').hidden ? 5 : 28);
  const waiting = stream.waiting;
  $('loading-county').value = stream.loaded / (stream.loaded + waiting);
  if (!waiting) $('veil').hidden = true;
  if (!$('veil').hidden) return;
  if (now - lastHud >= 100) {
    hud();
    lastHud = now;
    $('streaming').hidden = !waiting;
    if (waiting) $('streaming').textContent = 'Loading terrain…';
  }
  sky.update(camera, hour);
  sites.update(p);
  ground.update(p, elapsed);
  nature.update(p);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
window.addEventListener('pagehide', (e) => {
  if (e.persisted) return;
  renderer.setAnimationLoop(null);
  stream.dispose();
  for (const part of parts) part.dispose();
  sky.dispose();
  renderer.dispose();
});
