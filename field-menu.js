import { mapPoint, moveMap, zoomMap } from './map-camera.mjs';
import { drawCreek, drawFalls } from './creek.js';
import { city, woods, clearings, elevation, marketSquare, roads, towns, worldLimit } from './landscape.js';
import { bunker } from './sites.js';
import { fieldTools } from './supplies.js';
import { t } from './language.js';

export const mapRegions = [...towns, city, woods, { id: 'southFarm', x: 0, z: 466 }, { id: 'homeVillage', x: 0, z: -67 }];

export const items = {
  ...Object.fromEntries(Object.entries(fieldTools).map(([id, tool]) => [id, { type: tool.axe ? 'axeType' : 'melee' }])),
  knife: { type: 'melee' },
  bat: { type: 'melee' },
  crowbar: { type: 'melee' },
  axe: { type: 'axeType' },
  bandage: { type: 'healing', heal: 20 },
  medkit: { type: 'medkitHeal', heal: 45 },
  food: { type: 'foodHeal', heal: 10, hunger: 45 },
  water: { type: 'waterEffect', thirst: 60 },
  apple: { type: 'appleEffect', hunger: 15, thirst: 12 },
  milk: { type: 'milkEffect', hunger: 12, thirst: 35 },
  chocolate: { type: 'chocolateEffect', hunger: 25, stamina: 20 },
  bread: { type: 'breadEffect', hunger: 40 },
  soda: { type: 'sodaEffect', thirst: 30, stamina: 15 },
  salvage: { type: 'salvageWood', wood: 2 },
  smallPack: { capacity: 6 },
  largePack: { capacity: 9 },
};

// Elevation never changes during play. Sample it once, then render only the
// visible markers and tree crowns on top of the cached relief.
let relief;
function terrainRelief() {
  if (relief) return relief;
  relief = document.createElement('canvas');
  relief.width = relief.height = 300;
  const ctx = relief.getContext('2d');
  const step = 2 * worldLimit / relief.width;
  for (let row = 0; row < relief.height; row++) {
    for (let col = 0; col < relief.width; col++) {
      const x = col * step - worldLimit, z = row * step - worldLimit;
      const height = elevation(x, z);
      const slope = elevation(x + 4, z - 4) - height;
      const band = Math.floor((height + 3) / 2.5);
      ctx.fillStyle = `hsl(${87 - band * 2} 16% ${31 + band * 2 + slope * 3}%)`;
      ctx.fillRect(col, row, 1, 1);
    }
  }
  return relief;
}

const margin = 30;
const overview = { zoom: 1, x: 0, y: 0 };
function drawMap(canvas, buildings, position, yaw, bicycles, trees, view, target) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const span = size - margin * 2;
  const extent = span * view.zoom;
  const scale = extent / (worldLimit * 2);
  const toMap = value => size / 2 + value * scale;
  const dx = view.x * span, dy = view.y * span;
  ctx.fillStyle = '#252e25';
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.rect(margin, margin, span, span);
  ctx.clip();
  ctx.translate(dx, dy);
  ctx.drawImage(terrainRelief(), toMap(-worldLimit), toMap(-worldLimit), extent, extent);
  ctx.fillStyle = '#17392491';
  ctx.beginPath();
  for (const tree of trees) {
    if (tree.hits >= 3) continue;
    const x = toMap(tree.x), z = toMap(tree.z), r = tree.size * scale * 4;
    if (x + dx < -r || x + dx > size + r || z + dy < -r || z + dy > size + r) continue;
    ctx.moveTo(x + r, z);
    ctx.arc(x, z, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillStyle = '#353b40';
  ctx.fillRect(toMap(city.x - city.halfWidth - 5), toMap(city.z - city.halfDepth - 5),
    (city.halfWidth * 2 + 10) * scale, (city.halfDepth * 2 + 10) * scale);
  ctx.strokeStyle = '#e3ddbc25';
  ctx.lineWidth = 1;
  const gridStep = 100;
  for (let i = -Math.floor(worldLimit / gridStep) * gridStep; i < worldLimit; i += gridStep) {
    const line = toMap(i);
    ctx.beginPath();
    ctx.moveTo(line, margin - dy);
    ctx.lineTo(line, size - margin - dy);
    ctx.moveTo(margin - dx, line);
    ctx.lineTo(size - margin - dx, line);
    ctx.stroke();
  }
  drawCreek(ctx, toMap);
  ctx.lineCap = 'round';
  for (const { points, width } of roads) {
    ctx.beginPath();
    points.forEach(([x, z], i) => i ? ctx.lineTo(toMap(x), toMap(z)) : ctx.moveTo(toMap(x), toMap(z)));
    ctx.strokeStyle = '#524c3a';
    ctx.lineWidth = width * scale + 2;
    ctx.stroke();
    ctx.strokeStyle = '#d2be91';
    ctx.lineWidth = width * scale;
    ctx.stroke();
  }
  ctx.fillStyle = '#9bb8c2';
  ctx.beginPath();
  ctx.arc(toMap(marketSquare.x), toMap(marketSquare.z), 6, 0, Math.PI * 2);
  ctx.fill();
  for (const { x, z, width, depth, enterable, built, ruin, farm, pilot, cellar, metro, hospital, police, code } of buildings) {
    if (code === 'RW01') {
      ctx.save();
      ctx.font = 'bold 13px Arial';
      ctx.fillStyle = '#ffcf82';
      ctx.fillRect(toMap(x) - 4, toMap(z) - 4, 8, 8);
      ctx.strokeStyle = '#161e17';
      ctx.lineWidth = 3;
      ctx.strokeText(code, toMap(x) + 7, toMap(z) + 4);
      ctx.fillText(code, toMap(x) + 7, toMap(z) + 4);
      ctx.restore();
      continue;
    }
    if (police) {
      const px = toMap(x), pz = toMap(z);
      ctx.save();
      ctx.fillStyle = '#739dff';
      ctx.fillRect(px, pz - 2, 20, 4);
      ctx.fillRect(px + 14, pz - 9, 18, 18);
      ctx.fillStyle = '#0c1828';
      ctx.font = 'bold 14px Arial';
      ctx.fillText('P', px + 18, pz + 5);
      ctx.restore();
      continue;
    }
    if (hospital) {
      // Offset the cross from the neighbouring M3 badge, keeping its anchor on the hospital.
      const cx = toMap(x), cz = toMap(z);
      ctx.fillStyle = '#ac3027';
      ctx.fillRect(cx - 20, cz - 2, 20, 4);
      ctx.fillRect(cx - 27, cz - 10, 20, 20);
      ctx.fillStyle = '#fff';
      ctx.fillRect(cx - 24, cz - 2, 14, 4);
      ctx.fillRect(cx - 19, cz - 7, 4, 14);
      continue;
    }
    if (metro) {
      ctx.save();
      ctx.fillStyle = '#135777';
      ctx.fillRect(toMap(x) - 13, toMap(z) - 9, 26, 18);
      ctx.fillStyle = 'white';
      ctx.font = 'bold 13px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(metro, toMap(x), toMap(z) + 5);
      ctx.restore();
      continue;
    }
    if (cellar) {
      ctx.fillStyle = '#89d9db';
      ctx.fillRect(toMap(x) - 6, toMap(z) - 6, 12, 12);
      ctx.fillStyle = '#193638';
      for (let i = 0; i < 3; i++) ctx.fillRect(toMap(x) - 4, toMap(z) - 4 + i * 3, 8, 2);
      continue;
    }
    ctx.fillStyle = built ? '#f5a860' : farm ? '#cfb17a' : ruin ? '#beaa81' : enterable ? '#c7dc86' : '#737e6b';
    ctx.fillRect(toMap(x - width / 2), toMap(z - depth / 2), width * scale, depth * scale);
    if (pilot) {
      ctx.strokeStyle = '#ffca77';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(toMap(x), toMap(z), 10, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.font = 'bold 15px Arial';
      ctx.fillStyle = '#ffdc94';
      ctx.fillText('17', toMap(x) - 8, toMap(z) + 28);
    }
    if (farm) {
      ctx.strokeStyle = '#665036';
      ctx.lineWidth = 2;
      ctx.strokeRect(toMap(x - width / 2) + 1, toMap(z - depth / 2) + 1, width * scale - 2, depth * scale - 2);
    }
  }
  for (const camp of buildings.filter(b => b.camp)) {
    const x = toMap(camp.x), z = toMap(camp.z);
    ctx.save();
    ctx.strokeStyle = '#22291b';
    ctx.lineWidth = 4;
    ctx.fillStyle = '#ffcd77';
    ctx.font = 'bold 13px Arial';
    ctx.strokeText('⌂ BASE', x + 6, z - 8);
    ctx.fillText('⌂ BASE', x + 6, z - 8);
    ctx.restore();
  }
  // Mark level building sites with a tent on the forest map.
  for (const [x, z] of clearings) {
    const cx = toMap(x), cz = toMap(z);
    ctx.fillStyle = '#e6ce89';
    ctx.strokeStyle = '#253326';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cz + 4);
    ctx.lineTo(cx, cz - 6);
    ctx.lineTo(cx + 6, cz + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cz - 1);
    ctx.lineTo(cx, cz + 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#9be3e5';
  for (const { x, z } of bicycles) {
    ctx.beginPath();
    ctx.arc(toMap(x), toMap(z), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Arial';
  ctx.fillStyle = '#f0edcf';
  ctx.strokeStyle = '#2c392e';
  ctx.lineWidth = 3;
  // Keep the central labels clear of the metro, bunker and cellar symbols.
  const offsets = {
    pinecross: [-62, 3], eastgate: [55, 4], mill: [-55, 0],
    homeVillage: [64, -6], woods: [82, 7], southFarm: [2, 25], grove: [-32, 17],
  };
  for (const { id, x, z } of mapRegions) {
    const [dx, dy] = offsets[id] ?? [0, id === city.id ? -33 : -13];
    ctx.strokeText(t(id), toMap(x) + dx, toMap(z) + dy);
    ctx.fillText(t(id), toMap(x) + dx, toMap(z) + dy);
  }
  // Offset the label west of the road so it survives a player marker on the hatch.
  const bx = toMap(bunker.x), bz = toMap(bunker.z);
  ctx.fillStyle = '#ffc36d';
  ctx.strokeStyle = '#18231e';
  ctx.beginPath();
  ctx.moveTo(bx, bz - 8);
  ctx.lineTo(bx + 8, bz);
  ctx.lineTo(bx, bz + 8);
  ctx.lineTo(bx - 8, bz);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.strokeText(t('bunkerLabel'), bx - 13, bz + 5);
  ctx.fillText(t('bunkerLabel'), bx - 13, bz + 5);
  drawFalls(ctx, toMap);
  if (target) {
    ctx.beginPath();
    ctx.arc(toMap(target.x), toMap(target.z), 12, 0, Math.PI * 2);
    ctx.strokeStyle = '#192217';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#e1ff87';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.translate(toMap(position.x), toMap(position.z));
  ctx.rotate(yaw * -1);
  ctx.fillStyle = '#ff9967';
  ctx.strokeStyle = '#1a211c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(7, 7);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.font = 'bold 14px Arial';
  ctx.fillStyle = '#d5ddcc';
  ctx.textAlign = 'center';
  ctx.fillText(t('north'), size / 2, 21);
  ctx.strokeStyle = '#d5ddcc';
  ctx.beginPath();
  const metres = view.zoom > 8 ? 25 : 100;
  ctx.moveTo(size - 30 - metres * scale, size - 16);
  ctx.lineTo(size - 30, size - 16);
  ctx.stroke();
  ctx.textAlign = 'right';
  ctx.font = '11px Arial';
  ctx.fillText(metres + ' m', size - 35 - metres * scale, size - 12);
}

export function createWorldMap(canvas, buildings, player, bicycles, trees, dev) {
  const less = document.querySelector('#map-out'), more = document.querySelector('#map-in');
  const reset = document.querySelector('#map-reset'), locate = document.querySelector('#map-locate');
  const scaleLabel = document.querySelector('#map-zoom');
  let view = overview, drag, frame, heading;
  function render() {
    frame = null;
    if (!canvas.clientWidth) return;
    drawMap(canvas, buildings, player.position, heading, bicycles.map(bike => bike.root.position), trees, view, dev?.target);
    scaleLabel.value = Math.round(view.zoom * 100) + '%';
    less.disabled = reset.disabled = view.zoom === 1;
    more.disabled = view.zoom === 16;
    canvas.classList.toggle('zoomed', view.zoom > 1);
  }
  function change(next) {
    view = next;
    if (!frame) frame = requestAnimationFrame(render);
  }
  function pointer(event) {
    const rect = canvas.getBoundingClientRect();
    const span = canvas.clientWidth * (1 - 2 * margin / canvas.width);
    return {
      x: (event.clientX - rect.left - rect.width / 2) / span,
      y: (event.clientY - rect.top - rect.height / 2) / span,
    };
  }
  if (dev) document.querySelector('.map-tools').addEventListener('preview', () => change(view));
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const { x, y } = pointer(event);
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    const delta = Math.max(-240, Math.min(240, event.deltaY * units));
    change(zoomMap(view, 2 ** (-delta / 360), x, y));
  }, { passive: false });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || (view.zoom === 1 && !dev?.active)) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { ...pointer(event), id: event.pointerId, start: view, moved: false };
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const { x, y } = pointer(event);
    const dx = x - drag.x, dy = y - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) * canvas.clientWidth < 5) return;
    drag.moved = true;
    change(moveMap(drag.start, drag.start.x + dx, drag.start.y + dy));
  });
  canvas.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId || drag.moved || !dev?.active) return;
    const { x, y } = pointer(event);
    const point = mapPoint(view, x, y, worldLimit);
    if (point) dev.pick(point);
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  less.onclick = () => change(zoomMap(view, .5));
  more.onclick = () => change(zoomMap(view, 2));
  reset.onclick = () => change(overview);
  locate.onclick = () => {
    const zoom = Math.max(4, view.zoom);
    const factor = -zoom / (worldLimit * 2);
    change(moveMap(view, player.position.x * factor, player.position.z * factor, zoom));
  };
  return yaw => {
    heading = yaw;
    drag = null;
    change(overview);
  };
}
