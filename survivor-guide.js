import * as THREE from 'three';
import { createStage } from './character-stage.js';
import { loadCharacterKit, addCharacterModel, playCharacterClip, sampleCharacterPose } from './character-models.js';
import { createSupply, poseSupply } from './survivor-props.js';
import { loadSupplies, lootModel } from './supplies.js';
import './infected-guide.css';

document.title = 'Last Watch · Survivor animations';
document.body.className = 'guide survivor';
document.body.innerHTML = `
  <header><a href="./">← Last Watch</a><span>SURVIVOR &nbsp; / &nbsp; MOTION LIBRARY</span></header>
  <main>
    <nav aria-label="Clips"></nav>
    <section>
      <div id="stage"><p id="loading">Loading survivor…</p></div>
      <div class="identity"><small></small><h1></h1></div>
      <button id="focus">Rear view</button>
    </section>
    <footer>
      <button id="pause">Pause</button>
      <input type="range" min="0" max="1000" value="0" aria-label="Timeline">
      <output></output>
      <button id="rate">1×</button>
    </footer>
  </main>`;
const { stage, scene, camera, controls, renderer } = createStage();
const [[model], assets] = await Promise.all([loadCharacterKit(true), loadSupplies()]);
const actor = new THREE.Group();
scene.add(actor);
addCharacterModel(actor, model, false);
actor.rotation.y = Math.PI;
const rig = actor.userData.characterRig;
const props = {};
for (const [action, item] of Object.entries({ Drink: 'water', Eat: 'apple', Bandage: 'bandage' })) {
  props[action] = createSupply(lootModel(assets, item), action);
  actor.add(props[action]);
}
const nav = document.querySelector('nav');
const pause = document.querySelector('#pause');
const rate = document.querySelector('#rate');
const timeline = document.querySelector('input');
const output = document.querySelector('output');
const view = document.querySelector('#focus');
const names = ['Idle', 'Walk', 'Run', 'Jump', 'Fall', 'Land', 'Climb', 'Recover', 'Drink', 'Eat',
  'Bandage', 'Pickup', 'OpenChest', 'Stab', 'Slash', 'Chop', 'Hit', 'Death', 'Board', 'Ride', 'Alight']
  .filter(name => rig.clips.has(name));
let index, paused = false, speed = 1, rear = false;
function frame() {
  const dead = rig.name === 'Death';
  const distance = (dead ? 5.4 : 4.1) * Math.max(1, .7 / camera.aspect);
  controls.target.set(0, dead ? .52 : .98, 0);
  camera.position.copy(controls.target).add(new THREE.Vector3(.39, dead ? .45 : .04, rear ? -1 : 1).multiplyScalar(distance));
  controls.update();
}
function resize() {
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  camera.aspect = stage.clientWidth / stage.clientHeight;
  camera.updateProjectionMatrix();
  frame();
}
function setPaused(value) {
  paused = value;
  pause.textContent = paused ? 'Play' : 'Pause';
}
function select(i) {
  index = (i + names.length) % names.length;
  const name = names[index];
  for (const prop of Object.values(props)) prop.visible = false;
  rig.mixer.stopAllAction();
  rig.active = null;
  playCharacterClip(actor, name);
  rig.active.stopFading().setEffectiveWeight(1);
  sampleCharacterPose(rig, 0);
  setPaused(false);
  Array.from(nav.children).forEach((button, j) => button.setAttribute('aria-pressed', index === j));
  nav.children[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  document.querySelector('h1').textContent = name === 'OpenChest' ? 'Open chest' : name;
  document.querySelector('small').textContent = 'CLIP ' + String(index + 1).padStart(2, '0') + ' / ' + names.length;
  const url = new URL(location.href);
  url.searchParams.set('survivor', name);
  history.replaceState(null, '', url);
  frame();
}
names.forEach((name, i) => {
  const button = document.createElement('button');
  button.textContent = String(i + 1).padStart(2, '0') + '   ' + (name === 'OpenChest' ? 'Open chest' : name);
  button.onclick = () => select(i);
  nav.append(button);
});
view.onclick = () => {
  rear = !rear;
  view.textContent = rear ? 'Front view' : 'Rear view';
  frame();
};
pause.onclick = () => setPaused(!paused);
rate.onclick = () => {
  speed = speed === 1 ? .5 : speed === .5 ? .25 : 1;
  rate.textContent = speed + '×';
};
timeline.oninput = () => {
  setPaused(true);
  rig.active.time = rig.active.getClip().duration * Math.min(.99999, timeline.valueAsNumber / 1000);
  sampleCharacterPose(rig, 0);
  updateTimeline();
};
window.addEventListener('keydown', event => {
  if (event.target === timeline) return;
  if (event.key === 'ArrowRight') select(index + 1);
  if (event.key === 'ArrowLeft') select(index - 1);
});
document.querySelector('#loading').remove();
resize();
new ResizeObserver(resize).observe(stage);
select(Math.max(0, names.indexOf(new URLSearchParams(location.search).get('survivor'))));
function updateTimeline() {
  const duration = rig.active.getClip().duration;
  const progress = rig.active.time / duration;
  if (props[rig.name]) poseSupply(actor, props[rig.name], rig.name, progress);
  timeline.value = progress * 1000;
  output.textContent = rig.active.time.toFixed(2) + ' / ' + duration.toFixed(2) + ' s';
}
let previous = performance.now();
renderer.setAnimationLoop(now => {
  const dt = Math.min(.08, (now - previous) / 1000);
  previous = now;
  if (!paused) sampleCharacterPose(rig, dt * speed);
  updateTimeline();
  renderer.render(scene, camera);
});
