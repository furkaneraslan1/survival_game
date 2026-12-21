import { heightAt } from './county-land.mjs';
import { proposal } from './atlas/proposal.mjs';
export function countyChart(terrainOnly = false) {
  const base = document.createElement('canvas');
  base.width = base.height = 640;
  const ctx = base.getContext('2d');
  const screen = (v) => 320 + (v * 640) / 6000;

  const img = ctx.createImageData(640, 640);
  for (let y = 0; y < 640; y++)
    for (let x = 0; x < 640; x++) {
      const h = heightAt(((x - 320) * 6000) / 640, ((y - 320) * 6000) / 640),
        i = (y * 640 + x) * 4;
      const tone = h * 0.67 + (h % 12 < 1.6 ? -9 : 0);
      img.data[i] = h < 0 ? 27 : 52 + tone;
      img.data[i + 1] = h < 0 ? 70 : 78 + tone;
      img.data[i + 2] = h < 0 ? 90 : 64 + tone;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  for (const f of proposal.features) {
    if (f.form === 'pin' || (terrainOnly && f.form !== 'area')) continue;
    ctx.beginPath();
    for (const [x, z] of f.points) ctx.lineTo(screen(x), screen(z));
    if (f.form === 'area') {
      ctx.closePath();
      ctx.fillStyle =
        { zone: '#a1edbf70', forest: '#19362396', city: '#99878099', fields: '#c4995773', lake: '#18455d' }[
          f.kind
        ] || '#e4ccd51f';
      ctx.fill();
    } else {
      ctx.lineWidth = f.kind === 'journey' ? 5 : 2;
      ctx.strokeStyle = f.kind === 'journey' ? '#ffbf6a' : f.kind === 'river' ? '#76c2d2' : '#efe0b177';
      ctx.stroke();
    }
  }
  return base;
}
