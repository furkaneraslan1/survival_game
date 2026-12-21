import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createStage } from './character-stage.js';
import { fitModel } from './selected-models.js';
import { groups, survivors, title, moves, portrait, fitHarness, dress, release, loadSurvivor } from './survivors.js';

const $ = (id) => document.getElementById(id);
const library = (name) =>
  groups['Motion capture'].includes(name)
    ? 'Rocketbox'
    : ['Hook', 'Search', 'Throw', 'Chop', 'Carry'].includes(name)
      ? 'Quaternius 2'
      : 'Quaternius 1';
const url = new URL(location.href);
const query = url.searchParams;
const saved = new Set(survivors.filter((id) => localStorage.getItem('lw-cast-' + id) === 'yes'));
const { stage, renderer, camera, scene, controls } = createStage();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const packReady = loader
  .loadAsync('/assets/selected/E3.glb')
  .then((g) => fitModel(g.scene, 0.51))
  .catch(() => null);
let selected = survivors.includes(query.get('id')) ? query.get('id') : survivors[0];
let motion = moves.includes(query.get('clip')) ? query.get('clip') : 'Idle';
let view = ['rear', 'close'].includes(query.get('view')) ? query.get('view') : 'front';
let actor,
  mixer,
  clips,
  action,
  mount,
  request = 0;
let paused = false,
  speed = 1,
  filtered = false;
const pressed = (button) => button.getAttribute('aria-pressed') === 'true';
const mark = (button, on) => button.setAttribute('aria-pressed', String(on));
const list = () => survivors.filter((id) => !filtered || saved.has(id));
const updateUrl = () => {
  for (const [k, v] of Object.entries({
    id: selected,
    clip: motion,
    view,
    pack: +pressed($('pack')),
    finish: +pressed($('finish')),
  }))
    query.set(k, v);
  history.replaceState(null, '', url);
};
for (const id of ['finish', 'pack']) mark($(id), query.get(id) !== '0');

// Survey markings on the floor give the stationary gait cycles a scale reference.
const disc = scene.children.find((o) => o.isMesh);
disc.material.color.setHex(0x192425);
renderer.toneMappingExposure = 1.08;
for (const lamp of scene.children.filter((o) => o.isDirectionalLight)) {
  if (lamp.position.z < 0) {
    lamp.color.setHex(0xffc383);
    lamp.intensity = 3.1;
  }
  if (lamp.castShadow) {
    lamp.position.set(2, 4, 4);
    lamp.shadow.normalBias = 0.007;
    lamp.shadow.mapSize.set(2048, 2048);
  }
}
const marks = [];
for (let i = 0; i < 120; i++) {
  const angle = (i * Math.PI) / 60;
  for (const r of [i % 10 === 0 ? 0.81 : 0.877, 0.9])
    marks.push(Math.cos(angle) * r, 0.001, Math.sin(angle) * r);
}
const grid = new T.BufferGeometry();
grid.setAttribute('position', new T.Float32BufferAttribute(marks, 3));
scene.add(
  new T.LineSegments(grid, new T.LineBasicMaterial({ color: 0xbab9a0, transparent: true, opacity: 0.46 }))
);
for (const r of [0.92, 1.52]) {
  const ring = new T.Mesh(
    new T.RingGeometry(r, r + 0.003, 128),
    new T.MeshBasicMaterial({ color: 0x9ca292, opacity: 0.42, transparent: true })
  );
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
}
function frame() {
  const close = view === 'close';
  const d = (close ? 1.48 : 4.15) * Math.max(1, (close ? 0.96 : 0.61) / camera.aspect);
  const height = actor?.userData.height || 1.77;
  controls.target.set(0, close ? height - 0.27 : height * 0.52, 0);
  camera.position
    .copy(controls.target)
    .add(new T.Vector3(close ? -0.25 : 0.35, 0.09, view === 'rear' ? -1 : 1).normalize().multiplyScalar(d));
  controls.update();
  document.querySelectorAll('[data-view]').forEach((b) => mark(b, view === b.dataset.view));
}
function resize() {
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  camera.aspect = stage.clientWidth / stage.clientHeight;
  camera.updateProjectionMatrix();
  frame();
}
new ResizeObserver(resize).observe(stage);
resize();
document.querySelectorAll('[data-view]').forEach(
  (b) =>
    (b.onclick = () => {
      view = b.dataset.view;
      frame();
      updateUrl();
    })
);

function refreshGear() {
  if (!actor) return;
  mount.visible = pressed($('pack'));
  dress(actor, pressed($('finish')) ? 'Weathered' : 'Original');
}
for (const id of ['pack', 'finish'])
  $(id).onclick = () => {
    mark($(id), !pressed($(id)));
    refreshGear();
    updateUrl();
  };

function setPaused(value) {
  paused = value;
  $('play').textContent = value ? '▶' : 'Ⅱ';
  $('play').setAttribute('aria-label', value ? 'Play' : 'Pause');
}
function play(name) {
  if (!clips) return;
  const next = mixer.clipAction(clips.find((c) => c.name === name));
  const previous = action;
  if (previous && previous !== next && !paused) previous.fadeOut(0.16);
  else mixer.stopAllAction();
  action = next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
  if (previous && previous !== action && !paused) action.fadeIn(0.16);
  setPaused(false);
  $('action').textContent = name;
  $('source').textContent = library(name);
  for (const b of document.querySelectorAll('.choices button')) mark(b, b.textContent === name);
}
function selectClip(name) {
  motion = name;
  play(name);
  updateUrl();
}
for (const [label, names] of Object.entries(groups)) {
  const block = document.createElement('div');
  block.innerHTML = '<div class="group">' + label + '</div><div class="choices"></div>';
  for (const name of names) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => selectClip(name);
    block.lastChild.append(b);
  }
  $('motions').append(block);
}
$('play').onclick = () => setPaused(!paused);
$('seek').oninput = () => {
  if (!action) return;
  setPaused(true);
  mixer.stopAllAction();
  action.reset().setEffectiveWeight(1).play();
  action.time = action.getClip().duration * Math.min(0.99999, $('seek').valueAsNumber / 1000);
  mixer.update(0);
};
$('rate').onclick = () => {
  speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1;
  $('rate').textContent = speed + '×';
};
$('about').onclick = () => document.querySelector('dialog').showModal();

function roster() {
  const visible = list();
  $('count').textContent = String(visible.length).padStart(2, '0');
  $('filter').textContent = 'Shortlist (' + saved.size + ')';
  $('filter').disabled = !saved.size;
  mark($('filter'), filtered);
  $('prev').disabled = $('next').disabled = visible.length <= 1;
  mark($('save'), saved.has(selected));
  $('save').textContent = saved.has(selected) ? '★ Saved' : '☆ Shortlist';
  $('cast').replaceChildren(
    ...visible.map((id) => {
      const button = document.createElement('button');
      button.innerHTML =
        '<img alt="" src="' + portrait(id) + '"><b>' + title(id) + '</b>' + (saved.has(id) ? '<i>★</i>' : '');
      mark(button, selected === id);
      button.onclick = () => choose(id);
      return button;
    })
  );
  const current = $('cast').querySelector('[aria-pressed=true]');
  if (current && $('cast').scrollWidth > $('cast').clientWidth)
    $('cast').scrollLeft = current.offsetLeft - $('cast').offsetLeft;
}
$('save').onclick = () => {
  if (saved.has(selected)) {
    saved.delete(selected);
    localStorage.removeItem('lw-cast-' + selected);
    if (!saved.size) filtered = false;
    if (filtered) return choose(list()[0]);
  } else {
    saved.add(selected);
    localStorage.setItem('lw-cast-' + selected, 'yes');
  }
  roster();
};
$('filter').onclick = () => {
  filtered = !filtered;
  if (list().includes(selected)) roster();
  else choose(list()[0]);
};
function cycle(delta) {
  const ids = list();
  choose(ids[(ids.indexOf(selected) + delta + ids.length) % ids.length]);
}
$('prev').onclick = () => cycle(-1);
$('next').onclick = () => cycle(1);

async function choose(id) {
  const token = ++request;
  selected = id;
  roster();
  updateUrl();
  $('status').hidden = false;
  $('status').textContent = 'Loading ' + title(id) + '…';
  document.querySelector('h1').textContent = title(id);
  $('code').textContent = 'Survivor / ' + String(survivors.indexOf(id) + 1).padStart(2, '0');
  $('metrics').textContent = 'Loading model…';
  if (actor) {
    // Keep the shared backpack alive while disposing this survivor's straps.
    mount?.getObjectByName('PreviewPack')?.removeFromParent();
    scene.remove(actor);
    mixer.stopAllAction();
    release(actor);
    actor = action = mixer = clips = null;
  }
  try {
    const [gltf, pack] = await Promise.all([loadSurvivor(id), packReady]);
    if (token !== request) return release(gltf.scene);
    actor = gltf.scene;
    let triangles = 0;
    actor.traverse((n) => {
      if (!n.isMesh) return;
      n.castShadow = true;
      n.frustumCulled = false;
      triangles += n.geometry.index.count / 3;
      if (n.name === 'Hair') {
        n.material.alphaTest = 0.35;
        n.material.depthWrite = true;
      }
    });
    const spine = actor.getObjectByName('Spine2');
    mount = new T.Group();
    mount.quaternion.copy(spine.getWorldQuaternion(new T.Quaternion()).invert());
    spine.add(mount);
    if (pack) {
      pack.name = 'PreviewPack';
      fitHarness(actor, mount, pack);
    } else {
      mark($('pack'), false);
      $('pack').disabled = true;
      $('pack').textContent = 'Unavailable';
    }
    scene.add(actor);
    mixer = new T.AnimationMixer(actor);
    clips = gltf.animations;
    play('Idle');
    mixer.update(0.08);
    mount.visible = false;
    const bounds = new T.Box3();
    actor.traverseVisible((n) => {
      if (n.isMesh) bounds.expandByObject(n, true);
    });
    actor.position.y = -bounds.min.y;
    actor.userData.height = bounds.max.y - bounds.min.y;
    refreshGear();
    mixer.stopAllAction();
    action = null;
    locomotion();
    $('metrics').textContent =
      triangles.toLocaleString('en-US') + ' triangles · ' + moves.length + ' motions';
    $('status').hidden = true;
    frame();
  } catch (error) {
    if (token !== request) return;
    $('metrics').textContent = 'Preview unavailable';
    $('status').textContent = 'Couldn’t load ' + title(id) + '. Select to retry.';
    console.error(error);
  }
}

const held = new Set();
function locomotion() {
  const name = held.has('KeyW')
    ? held.has('KeyC')
      ? 'Crouch'
      : held.has('ShiftLeft') || held.has('ShiftRight')
        ? 'Sprint'
        : 'Jog'
    : motion;
  if (action?.getClip().name !== name) play(name);
}
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog').open) return;
  if (/^(KeyW|KeyC|ShiftLeft|ShiftRight)$/.test(e.code)) {
    held.add(e.code);
    locomotion();
  }
  if (e.target === $('seek')) return;
  if (e.code === 'ArrowRight') cycle(1);
  if (e.code === 'ArrowLeft') cycle(-1);
  if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
    e.preventDefault();
    setPaused(!paused);
  }
});
window.addEventListener('keyup', (e) => {
  if (held.delete(e.code)) locomotion();
});
window.addEventListener('blur', () => {
  held.clear();
  locomotion();
});
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.max(0, Math.min(0.08, (now - last) / 1000));
  last = now;
  if (!action) return;
  if (!paused) mixer.update(dt * speed);
  const duration = action.getClip().duration;
  $('seek').value = (action.time * 1000) / duration;
  $('time').textContent = action.time.toFixed(2) + ' / ' + duration.toFixed(2) + ' s';
  renderer.render(scene, camera);
});
choose(selected);
