import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createStage } from './character-stage.js';
import {
  title,
  survivors,
  portrait,
  loadSurvivor,
  finishes,
  dress,
  identity,
  release,
  moves,
} from './survivors.js';
import license from './assets/casting/LICENSE?raw';
import notice from './assets/casting/THIRD_PARTY_NOTICES.md?raw';

const el = (id) => document.getElementById(id);
const storageKey = 'last-watch.guest-survivor';
export function initialIdentity(account) {
  if (account) return identity(account.state?.player?.survivor);
  try {
    return identity(JSON.parse(localStorage.getItem(storageKey)));
  } catch {
    return identity();
  }
}

export function progress(value, message) {
  el('world-progress').value = value;
  el('loading-label').textContent = message;
}

export function welcome({ initial, model, account, spawn }) {
  const panel = el('enlist'),
    status = el('model-status'),
    name = el('nickname'),
    demo = el('demo');
  const current = { ...initial };
  let preview,
    stage,
    selection = model,
    request = 0,
    rear = false;
  el('credits').querySelector('pre').textContent = notice + '\n' + license;
  el('show-credits').onclick = () => el('credits').showModal();
  el('dev-links').hidden = !import.meta.env.DEV;
  el('spawn-note').textContent = account?.state
    ? 'Continue with your saved inventory, shelters and progress.'
    : 'You start unarmed. Search nearby buildings for tools, food and a backpack.';
  name.value = current.name;
  if (account?.state) el('spawn').firstChild.textContent = 'Continue world ';
  for (const id of survivors) {
    const button = document.createElement('button');
    button.dataset.id = id;
    button.innerHTML = '<img alt="" src="' + portrait(id) + '"><b>' + title(id) + '</b>';
    button.onclick = () => choose(id);
    el('portraits').append(button);
  }
  for (const [label, color] of Object.entries(finishes)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.style.setProperty('--swatch', color);
    button.onclick = () => finish(label);
    el('colors').append(button);
  }
  function finish(label) {
    current.finish = label;
    el('finish-name').textContent = label;
    for (const b of el('colors').children) b.setAttribute('aria-pressed', b.title === label);
    if (preview) dress(preview.actor, label);
  }
  for (const label of moves) demo.add(new Option(label, label));
  function play() {
    if (!preview) return;
    const { mixer, clips } = preview;
    mixer.stopAllAction();
    mixer
      .clipAction(clips.find((c) => c.name === demo.value))
      .reset()
      .play();
    mixer.update(0);
  }
  demo.onchange = play;
  function frame() {
    const { renderer, camera, controls, stage: host } = stage;
    if (!host.clientHeight) return;
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    controls.target.set(0, 0.92, 0);
    camera.position
      .copy(controls.target)
      .add(
        new T.Vector3(0.26, 0.09, rear ? -1 : 1)
          .normalize()
          .multiplyScalar(3.9 * Math.max(1, 0.58 / camera.aspect))
      );
    controls.update();
  }
  el('turn').onclick = () => {
    rear = !rear;
    el('turn').textContent = rear ? 'Front view' : 'Rear view';
    frame();
  };
  function clearPreview() {
    if (!preview) return;
    const { actor, mixer } = preview;
    mixer.stopAllAction();
    actor.removeFromParent();
    // Geometry and textures are shared with the selected gameplay model.
    actor.traverse((n) => {
      n.skeleton?.dispose();
      n.userData.fabric?.dispose();
    });
    preview = null;
  }
  async function choose(id) {
    const token = ++request;
    if (name.value === title(current.id) || !name.value.trim()) name.value = title(id);
    current.id = id;
    name.placeholder = title(id);
    el('chosen').textContent = title(id);
    el('survivor-number').textContent = 'Survivor / ' + String(survivors.indexOf(id) + 1).padStart(2, '0');
    for (const b of el('portraits').children) b.setAttribute('aria-pressed', b.dataset.id === id);
    el('spawn').disabled = true;
    status.textContent = 'Loading ' + title(id) + '…';
    clearPreview();
    try {
      const next =
        selection.survivorId === id ? selection : id === model.survivorId ? model : await loadSurvivor(id);
      if (token !== request) {
        if (next !== model && next !== selection) release(next.scene);
        return;
      }
      if (selection !== next && selection !== model) release(selection.scene);
      selection = next;
      const actor = clone(next.scene);
      actor.traverse((n) => {
        if (!n.isMesh) return;
        n.castShadow = true;
        n.frustumCulled = false;
        if (n.name === 'Hair') {
          n.material.alphaTest = 0.35;
          n.material.depthWrite = true;
        }
      });
      const mixer = new T.AnimationMixer(actor);
      stage.scene.add(actor);
      preview = { actor, mixer, clips: next.animations };
      finish(current.finish);
      mixer.clipAction(next.animations.find((c) => c.name === 'Idle')).play();
      mixer.update(0.08);
      actor.position.y = -new T.Box3().setFromObject(actor, true).min.y;
      play();
      status.textContent = '';
      el('spawn').disabled = false;
    } catch (error) {
      if (token !== request) return;
      console.error(error);
      status.textContent = 'Could not load this survivor. Select a portrait to retry.';
    }
  }

  el('choose').onclick = () => {
    panel.hidden = false;
    el('overlay').inert = true;
    if (!stage) {
      stage = createStage();
      stage.renderer.toneMappingExposure = 1.08;
      stage.scene.children
        .filter((c) => c.isDirectionalLight && c.position.z < 0)
        .forEach((l) => {
          l.color.setHex(0xffc383);
          l.intensity = 3;
        });
      window.addEventListener('resize', frame);
    }
    frame();
    choose(current.id);
    let last = performance.now();
    stage.renderer.setAnimationLoop((now) => {
      preview?.mixer.update(Math.max(0, Math.min(0.08, (now - last) / 1000)));
      last = now;
      stage.renderer.render(stage.scene, stage.camera);
    });
    const active = el('portraits').querySelector('[aria-pressed=true]');
    active.focus({ preventScroll: true });
    active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  function close() {
    ++request;
    panel.hidden = true;
    el('overlay').inert = false;
    stage.renderer.setAnimationLoop(null);
    clearPreview();
  }
  el('back-home').onclick = () => {
    close();
    el('choose').focus();
  };
  panel.onkeydown = (e) => {
    if (e.key === 'Escape') el('back-home').click();
    if (e.target === name || e.target === demo || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const step = e.key === 'ArrowRight' ? 1 : -1;
    const b =
      el('portraits').children[(survivors.indexOf(current.id) + step + survivors.length) % survivors.length];
    b.click();
    b.focus();
  };
  el('create-form').onsubmit = (e) => {
    e.preventDefault();
    if (!preview || el('spawn').disabled) return;
    const choice = identity({ ...current, name: name.value });
    if (!account) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(choice));
      } catch {
        /* private browsing */
      }
    }
    // Keep a single idle frame of the chosen outfit for the equipment panel.
    // Reuse the picker renderer so opening the inventory costs no WebGL context.
    const doll = el('survivor-doll');
    const { renderer, camera, scene, controls } = stage;
    preview.mixer.stopAllAction();
    preview.mixer.clipAction(preview.clips.find((clip) => clip.name === 'Idle')).reset().play();
    preview.mixer.update(0.35);
    const bounds = new T.Box3().setFromObject(preview.actor, true);
    const center = bounds.getCenter(new T.Vector3());
    controls.target.copy(center);
    camera.aspect = doll.width / doll.height;
    camera.position.copy(center).add(new T.Vector3(0.25, 0.02, 1).normalize()
      .multiplyScalar((bounds.max.y - bounds.min.y) * 1.84));
    camera.updateProjectionMatrix();
    controls.update();
    renderer.setPixelRatio(1);
    renderer.setSize(doll.width, doll.height, false);
    for (const child of scene.children) if (child.isMesh) child.visible = false;
    renderer.render(scene, camera);
    doll.getContext('2d').drawImage(renderer.domElement, 0, 0);
    close();
    window.removeEventListener('resize', frame);
    stage.controls.dispose();
    stage.renderer.dispose();
    stage.renderer.domElement.remove();
    stage = null;
    spawn(choice, selection);
    selection = model = null;
  };
  el('world-progress').value = 6;
  el('overlay').classList.remove('loading');
  el('choose').disabled = false;
}
