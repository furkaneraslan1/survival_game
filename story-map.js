import { countyChart } from './county-chart.js';
import { landmarks } from './atlas/geography.mjs';
import { proposal } from './atlas/proposal.mjs';
import { fromCampus, gate, encounters, routes, spawn, steward } from './story-route.mjs';
import { clamp, roadPath } from './county-land.mjs';

export function createStoryMap(player, yaw, stage) {
  const el = (id) => document.getElementById(id);
  const canvas = el('district-plan'),
    c = canvas.getContext('2d');
  const county = el('county-plan'),
    pin = el('map-pin');
  const half = canvas.width / 2;
  let base,
    zoom = 1,
    cx = 0,
    cz = 0,
    drag;
  const scale = () => (zoom * 2 * half) / 6400;
  function draw() {
    base ??= countyChart(true);
    const k = scale(),
      X = (x) => half + (x - cx) * k,
      Z = (z) => half + (z - cz) * k;
    const limit = Math.max(0, 3200 - half / k);
    cx = clamp(cx, -limit, limit);
    cz = clamp(cz, -limit, limit);
    c.fillStyle = '#13211f';
    c.fillRect(0, 0, 960, 960);
    c.drawImage(base, X(-3000), Z(-3000), 6000 * k, 6000 * k);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const spacing = zoom < 3 ? 500 : zoom < 10 ? 100 : 25;
    c.strokeStyle = '#cbe9d128';
    c.lineWidth = 1;
    c.beginPath();
    for (let v = -3000; v <= 3000; v += spacing) {
      c.moveTo(X(v), Z(-3000));
      c.lineTo(X(v), Z(3000));
      c.moveTo(X(-3000), Z(v));
      c.lineTo(X(3000), Z(v));
    }
    c.stroke();
    function line(points, color, width, dash = []) {
      c.beginPath();
      for (const { x, z } of points) c.lineTo(X(x), Z(z));
      c.strokeStyle = color;
      c.lineWidth = width;
      c.setLineDash(dash);
      c.stroke();
      c.setLineDash([]);
    }
    for (const f of proposal.features) {
      if (f.form === 'area' || f.form === 'pin' || f.id === 'leg-1' || f.id === 'r1') continue;
      const river = f.kind === 'river';
      line(
        roadPath(f).map(([x, z]) => ({ x, z })),
        river ? '#487f98' : f.kind === 'journey' ? '#d9b786' : '#c3c6b0a1',
        river ? Math.max(4, k * 32) : Math.max(2, k * 6)
      );
    }
    line([fromCampus({ x: 0, z: 8 }), ...routes[0]], '#ffba5d', Math.max(6, k * 7));
    line(routes[1], '#9bf2cc', Math.max(4, k * 2.6), [9, 8]);
    function caption(text, x, y, align = 'left', size = 24, color = '#fff5db') {
      c.font = 'bold ' + size + 'px Segoe UI';
      c.textAlign = align;
      c.strokeStyle = '#13211f';
      c.lineWidth = 7;
      c.strokeText(text, x, y);
      c.fillStyle = color;
      c.fillText(text, x, y);
    }
    if (zoom >= 3) {
      for (const { x, z } of encounters) {
        c.fillStyle = '#20382c';
        c.fillRect(X(x) - 10, Z(z) - 10, 20, 20);
        c.fillStyle = '#e5ffbd';
        c.fillRect(X(x) - 7, Z(z) - 2, 14, 4);
        c.fillRect(X(x) - 2, Z(z) - 7, 4, 14);
      }
      if (zoom >= 10) {
        for (const [x, z, w, d] of [
          [-25, 8, 50, 30],
          [12, -5.7, 16, 13.4],
          [12, -22.7, 16, 13.4],
        ]) {
          const q = fromCampus({ x, z });
          c.fillStyle = '#b9cec9';
          c.fillRect(X(q.x), Z(q.z), -w * k, -d * k);
        }
      }
    }
    for (const [i, l] of landmarks.entries()) {
      const { x, z } = i === 0 ? spawn : l;
      const u = X(x),
        v = Z(z);
      c.beginPath();
      c.arc(u, v, 11, 0, Math.PI * 2);
      c.fillStyle = i ? '#9cf0bd' : '#ffc781';
      c.fill();
      c.strokeStyle = '#142820';
      c.lineWidth = 4;
      c.stroke();
      if (u < 0 || u > 960 || v < 0 || v > 960) continue;
      const side = u > 645 ? -1 : 1;
      caption(l.name, u + side * 32, clamp(v + 8, 26, 947), side < 0 ? 'right' : 'left', 26);
    }
    if (stage() === 2 || stage() === 3) {
      const goal = stage() === 2 ? gate : steward;
      c.strokeStyle = '#ffd176';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(X(goal.x), Z(goal.z), 18, 0, Math.PI * 2);
      c.stroke();
      if (zoom >= 3)
        caption(
          stage() === 2 ? 'Gate 07' : 'Mara',
          clamp(X(goal.x), 50, 910),
          Z(goal.z) + 50,
          'center',
          22,
          '#ffcb71'
        );
    }
    c.save();
    c.translate(X(player.x), Z(player.z));
    c.rotate(-yaw());
    c.beginPath();
    c.moveTo(0, -23);
    c.lineTo(15, 16);
    c.lineTo(0, 10);
    c.lineTo(-15, 16);
    c.closePath();
    c.strokeStyle = '#152927';
    c.lineWidth = 7;
    c.stroke();
    c.fillStyle = 'white';
    c.fill();
    c.restore();
    caption('↑  N', 56, 77);
    if (zoom === 1) {
      caption('LAUREL AVE', 909, 63, 'right', 20, '#ffba5d');
      caption('BYPASS', 909, 91, 'right', 20, '#9bf2cc');
    } else caption('+  Aid cache', 909, 62, 'right', 21, '#e5ffbd');
    const units = zoom <= 2 ? 1000 : zoom <= 6 ? 250 : zoom <= 15 ? 100 : 25;
    c.fillStyle = '#f6e2b9';
    c.fillRect(48, 906, units * k, 5);
    caption(units + ' m', 48, 895, 'left', 21);
    el('map-location').textContent =
      'X ' + Math.round(player.x) + '   Z ' + Math.round(player.z) + '    /    ' + zoom.toFixed(1) + '×';
  }
  function magnify(factor, x = half, z = half) {
    const old = scale();
    zoom = clamp(zoom * factor, 1, 32);
    cx += (x - half) * (1 / old - 1 / scale());
    cz += (z - half) * (1 / old - 1 / scale());
    draw();
  }
  function locate() {
    cx = player.x;
    cz = player.z;
    draw();
  }
  el('map-in').onclick = () => magnify(2);
  el('map-out').onclick = () => magnify(0.5);
  el('map-center').onclick = () => {
    zoom = Math.max(zoom, 4);
    locate();
  };
  el('map-all').onclick = () => {
    zoom = 1;
    locate();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    const ratio = canvas.width / canvas.clientWidth;
    magnify(Math.exp(-e.deltaY * 0.0017), e.offsetX * ratio, e.offsetY * ratio);
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, z: e.clientY };
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const ratio = canvas.width / canvas.clientWidth / scale();
    cx += (drag.x - e.clientX) * ratio;
    cz += (drag.z - e.clientY) * ratio;
    drag = { x: e.clientX, z: e.clientY };
    draw();
  };
  canvas.onlostpointercapture = () => (drag = null);
  function show(plan) {
    county.hidden = plan;
    el('campus-plan').hidden = !plan;
    el('switch-plan').textContent = plan ? 'County map' : 'Hospital plan';
    const p = fromCampus(player);
    pin.hidden = !plan || p.z < -24 || p.z > 40 || Math.abs(p.x) > 29;
    pin.style.left = ((320 + p.x * 10) / 640) * 100 + '%';
    pin.style.top = ((370 + p.z * 10) / 920) * 100 + '%';
    pin.style.setProperty('--bearing', Math.PI - yaw() + 'rad');
    if (!plan) locate();
  }
  el('switch-plan').onclick = () => show(!county.hidden);
  return show;
}
