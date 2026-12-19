import { elevation, roads, worldLimit } from './landscape.js';
import { t } from './language.js';

export const items = {
  gun: { type: 'weapon' },
  knife: { type: 'melee' },
  axe: { type: 'axeType' },
  bandage: { type: 'healing' },
  smallPack: { capacity: 6 },
  largePack: { capacity: 9 },
};

export function drawMap(canvas, buildings, position, yaw) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const margin = 30;
  const scale = (size - margin * 2) / (worldLimit * 2);
  const toMap = value => size / 2 + value * scale;
  ctx.fillStyle = '#252e25';
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.rect(margin, margin, size - margin * 2, size - margin * 2);
  ctx.clip();
  for (let z = -worldLimit; z < worldLimit; z += 4) {
    for (let x = -worldLimit; x < worldLimit; x += 4) {
      const height = elevation(x, z);
      const slope = elevation(x + 4, z - 4) - height;
      const band = Math.floor((height + 3) / 2.5);
      ctx.fillStyle = `hsl(${87 - band * 2} 16% ${31 + band * 2 + slope * 3}%)`;
      ctx.fillRect(toMap(x), toMap(z), Math.ceil(4 * scale), Math.ceil(4 * scale));
    }
  }
  ctx.strokeStyle = '#e3ddbc25';
  ctx.lineWidth = 1;
  for (let i = -250; i <= 250; i += 50) {
    const line = toMap(i);
    ctx.beginPath();
    ctx.moveTo(line, margin);
    ctx.lineTo(line, size - margin);
    ctx.moveTo(margin, line);
    ctx.lineTo(size - margin, line);
    ctx.stroke();
  }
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
  for (const { x, z, width, depth, enterable, built } of buildings) {
    ctx.fillStyle = built ? '#f5a860' : enterable ? '#c7dc86' : '#737e6b';
    ctx.fillRect(toMap(x - width / 2), toMap(z - depth / 2), width * scale, depth * scale);
  }
  ctx.restore();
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
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = 'bold 14px Arial';
  ctx.fillStyle = '#d5ddcc';
  ctx.textAlign = 'center';
  ctx.fillText(t('north'), size / 2, 21);
  ctx.strokeStyle = '#d5ddcc';
  ctx.beginPath();
  ctx.moveTo(size - 30 - 50 * scale, size - 16);
  ctx.lineTo(size - 30, size - 16);
  ctx.stroke();
  ctx.textAlign = 'right';
  ctx.font = '11px Arial';
  ctx.fillText('50 m', size - 35 - 50 * scale, size - 12);
}
