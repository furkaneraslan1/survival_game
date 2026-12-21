import * as T from 'three';
import { buildPieces, makePiece, WALL_HEIGHT, buildIcon } from './construction.js';
import { interiorSite, restAtCamp } from './interiors.mjs';
import { floorAt, roomAt, sheltered, distance, gate, campus } from './story-route.mjs';
import { t } from './language.js';

export function storyCamp(scene, world, p, infected, vitals, notice) {
  const structures = [];
  let wood = 0,
    selected = '',
    turn = 0;
  const types = Object.keys(buildPieces);
  const plank = (color) => new T.MeshStandardMaterial({ color, roughness: 0.88 });
  const timber = plank(0x926847),
    ghost = new T.MeshBasicMaterial({ transparent: true, opacity: 0.52, depthWrite: false });
  const preview = new T.Group();
  scene.add(preview);
  const cube = new T.BoxGeometry();
  const kit = {
    doorWood: plank(0x553826),
    shingles: plank(0x344348),
    trim: plank(0xe4ddbb),
    blanket: plank(0x405e4c),
    windowGlass: new T.MeshStandardMaterial({
      color: 0x9cd1d7,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
    box(w, h, d, material, x, y, z, parent) {
      const mesh = new T.Mesh(cube, material);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = material !== ghost;
      parent.add(mesh);
      return mesh;
    },
    batchFurniture() {},
    addCollider() {},
  };
  function spend(amount) {
    if (wood < amount) return false;
    wood -= amount;
    return true;
  }
  function select(type) {
    selected = type;
    preview.clear();
    preview.visible = !!type;
    if (type) makePiece(kit, preview, type, ghost);
  }
  const decks = ['roof', 'stairs', 'floor', 'annex'];
  function contains(s, x, z, r = 0) {
    return Math.abs(x - s.x) < s.rx + r && Math.abs(z - s.z) < s.rz + r;
  }
  function height(x, z, y) {
    let h = floorAt(x, z);
    for (const s of structures) {
      if (!decks.includes(s.type) || !contains(s, x, z, 0.001)) continue;
      const rise =
        s.type === 'stairs'
          ? Math.min(
              WALL_HEIGHT,
              Math.max(0, (Math.ceil((1.5 + (x - s.x) * s.dx + (z - s.z) * s.dz) / 0.17) * WALL_HEIGHT) / 14)
            )
          : s.type === 'roof'
            ? WALL_HEIGHT + 0.19
            : 0.14;
      if (s.y + rise <= y + 0.39) h = Math.max(h, s.y + rise);
    }
    return h;
  }
  function site(yaw, pitch) {
    const s = interiorSite(selected, p, yaw, pitch, turn, height);
    if (decks.includes(selected)) s.rx = s.rz = 1.5;
    if (selected === 'window') {
      const wall = structures.find((b) => b.type === 'windowWall' && distance(b, s) < 1.6);
      if (wall) return { ...wall, type: 'window', boards: 1, contents: [] };
      return;
    }
    if (selected === 'roof') {
      const wall = structures.find(
        (b) => ['wall', 'doorway', 'windowWall'].includes(b.type) && distance(b, s) < 2.2
      );
      if (!wall) return;
      s.y = wall.y;
    }
    return s;
  }
  function clear(s) {
    if (!s || wood < buildPieces[selected].cost || structures.length >= 200) return false;
    if (selected === 'window') return !structures.some((b) => b.type === 'window' && distance(b, s) < 0.1);
    if (
      s.y < 0.08 ||
      roomAt(s) ||
      sheltered(s, 2) ||
      distance(s, gate) < 8 ||
      distance(s, campus) < 25 ||
      Math.max(Math.abs(s.x), Math.abs(s.z)) > 2996 ||
      !world.visible(p, s)
    )
      return false;
    if (
      structures.some(
        (b) =>
          Math.abs(b.x - s.x) < b.rx + s.rx - 0.02 &&
          Math.abs(b.z - s.z) < b.rz + s.rz - 0.02 &&
          b.type === s.type &&
          Math.abs(b.y - s.y) < 0.3
      )
    )
      return false;
    if (selected === 'roof') return true;
    if (
      contains(s, p.x, p.z, 0.4) ||
      infected.some((e) => e.hp && contains(s, e.actor.position.x, e.actor.position.z, 0.4))
    )
      return false;
    for (let x = -s.rx + 0.08; x < s.rx + 0.1; x += 0.16)
      for (let z = -s.rz + 0.08; z < s.rz + 0.1; z += 0.16) {
        if (Math.abs(height(s.x + x, s.z + z, s.y) - s.y) > 0.26 || world.blocked(s.x + x, s.z + z, 0.08))
          return false;
      }
    return true;
  }
  function place({ type, x, y, z, rotation, dx, dz, rx, rz, boards = 6, contents = [] }) {
    const group = new T.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotation;
    makePiece(kit, group, type, timber, true);
    scene.add(group);
    const s = { type, x, y, z, rotation, dx, dz, rx, rz, boards, contents, group, release: [] };
    structures.push(s);
    function block(u, v, w, d, h) {
      const point = group.localToWorld(new T.Vector3(u, 0, v));
      s.release.push(world.solid(point.x, point.z, w, d, h, rotation, s));
    }
    const { depth, height } = buildPieces[type];
    if (type === 'doorway') for (const side of [-1, 1]) block(side * 1.105, 0, 0.79, depth, height);
    else if (type === 'annex') {
      for (const a of [-1, 1]) for (const b of [-1, 1]) block(a * 1.41, b * 1.41, 0.14, 0.14, height);
    } else if (!decks.includes(type) && type !== 'window')
      block(0, 0, type === 'storage' ? 1.3 : type === 'camp' ? 0.88 : 3, depth, height);
  }
  function remove(s) {
    s.group.removeFromParent();
    for (const release of s.release) release();
    structures.splice(structures.indexOf(s), 1);
    if (s.type === 'windowWall') {
      const pane = structures.find((b) => b.type === 'window' && distance(b, s) < 0.1);
      if (pane) remove(pane);
    }
  }
  function damage(s, n) {
    s.boards -= n;
    if (s.contents.length) s.boards = Math.max(1, s.boards);
    if (s.boards > 0) return false;
    remove(s);
    return true;
  }
  function nearby() {
    return structures.find(
      (s) => ['storage', 'camp'].includes(s.type) && distance(p, s) < 2.2 && world.visible(p, s, 1, s)
    );
  }
  function rest() {
    notice(
      t(
        restAtCamp(
          vitals,
          infected.some((e) => e.hp && distance(e.actor.position, p) < 12)
        )
      )
    );
  }
  function canUndo() {
    const last = structures.at(-1);
    return last && !last.contents.length && distance(last, p) < 6;
  }
  function undo() {
    const last = structures.at(-1);
    if (!canUndo()) return;
    wood += buildPieces[last.type].cost;
    remove(last);
  }
  function menu(resume) {
    document.getElementById('build-wood').textContent = t('partCost', wood);
    const undoButton = document.getElementById('undo-build');
    undoButton.disabled = !canUndo();
    undoButton.onclick = () => {
      undo();
      menu(resume);
    };
    const options = document.getElementById('build-options');
    options.replaceChildren();
    types.forEach((type, index) => {
      const { cost } = buildPieces[type];
      const button = document.createElement('button');
      button.className = 'item-slot';
      button.disabled = wood < cost;
      const label = document.createElement('strong');
      label.textContent = (type === 'annex' ? 'P' : (index + 1) % 10) + ' · ' + t(type);
      const detail = document.createElement('small');
      detail.textContent = t('partCost', cost);
      button.append(buildIcon(type), label, detail);
      button.onclick = () => {
        select(type);
        resume();
      };
      options.append(button);
    });
    document.querySelector('.build-help').textContent =
      'Choose a piece, then click to place on clear ground outside the hospital and refuges. R rotates, Z undoes, X cancels.';
  }
  function input(code, yaw, pitch) {
    if (code === 'KeyX' && selected) {
      select('');
      return true;
    }
    if (!selected) return false;
    if (code === 'KeyR') turn = (turn + 1) % 4;
    else if (code === 'KeyZ') undo();
    else if (code === 'KeyE') {
      const s = site(yaw, pitch);
      if (clear(s)) {
        spend(buildPieces[selected].cost);
        place(s);
      } else notice('Need enough wood and clear, level ground');
    } else if (code === 'KeyP') select('annex');
    else if (/^Digit[0-9]$/.test(code)) select(types[(+code.slice(-1) + 9) % 10]);
    return true;
  }
  function draw(yaw, pitch) {
    if (!selected) return;
    const s = site(yaw, pitch);
    preview.visible = !!s;
    if (s) {
      preview.position.set(s.x, s.y, s.z);
      preview.rotation.y = s.rotation;
      ghost.color.setHex(clear(s) ? 0x72ffa6 : 0xff694c);
    }
  }
  return {
    height,
    spend,
    damage,
    input,
    draw,
    nearby,
    rest,
    menu,
    select,
    gather(amount) {
      wood += amount;
    },
    barrierAt: (x, z, r) =>
      structures.find((s) => !decks.includes(s.type) && s.type !== 'window' && contains(s, x, z, r)),
    get wood() {
      return wood;
    },
    get selected() {
      return selected;
    },
    get caption() {
      return (
        t(selected) +
        ' · ' +
        buildPieces[selected].cost +
        ' wood · 1–0 / P Choose · R Rotate · E Place · Z Undo · X Close'
      );
    },
    save: () => structures.map(({ group, release, ...s }) => ({ ...s, contents: [...s.contents] })),
    restore(count, list) {
      wood = count;
      for (const s of list) place(s);
    },
  };
}
