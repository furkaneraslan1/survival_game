import { valleyAt } from './valleys.mjs';
import { drawCreek, drawFalls } from './creek.js';
import { stations, stationAt, central, centralLength, platformOffset, trackHalf, railStairs } from './metro.js';
import { clearings, roads } from './landscape.js';
import { bunker, inBunker } from './sites.js';
import { t } from './language.js';

// North stays up. Cache the road paths and sample the local tree grid at 10 Hz.
export function createMinimap(canvas, forest, buildings, bicycles) {
  const ctx = canvas.getContext('2d');
  const routes = roads.map(({ width, points }) => {
    const path = new Path2D();
    for (const [x, z] of points) path.lineTo(x, z);
    return { path, width };
  });
  let last = -1;
  return (position, yaw, cellar, time) => {
    const { x, z } = position;
    if (inBunker(x, z, position.y)) cellar = bunker;
    const station = stationAt(position);
    if (time >= last && time - last < .1) return;
    last = time;
    const scale = station ? 4.8 : cellar ? 12 : 1.9;
    const centerX = station ? Math.max(station.x - 31, Math.min(station.x + 31, x)) : cellar ? cellar.x : x;
    const centerZ = station === central ? z : station ? station.z + platformOffset + 3 : cellar === bunker ? bunker.z : cellar ? cellar.z - 2 : z;
    ctx.setTransform(1, 0, 0, 1, 160, 160);
    ctx.clearRect(-160, -160, 320, 320);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 151, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = station || cellar ? '#141b1e' : '#424d3c';
    ctx.fillRect(-160, -160, 320, 320);
    ctx.scale(scale, scale);
    ctx.translate(-centerX, -centerZ);
    if (station === central) {
      const cx = central.x, cz = central.z + platformOffset;
      ctx.fillStyle = '#827e74';
      ctx.fillRect(cx - 1.6, cz - centralLength, 3.8, centralLength + 1);
      ctx.fillStyle = '#bdec9e';
      ctx.fillRect(cx - 1.7, cz + 1, 3.4, 17.5);
      ctx.font = 'bold 4px Arial';
      ctx.fillText(t('platformExit'), cx + 4, cz + 10);
      ctx.fillStyle = '#8dcff7';
      ctx.fillText('M1', cx + 4, cz - 6);
      ctx.fillText('M2', cx + 4, cz - 13);
    } else if (station) {
      const cx = station.x, cz = station.z + platformOffset;
      ctx.fillStyle = '#827e74';
      ctx.fillRect(cx - 26, cz - 1.6, 52, 3);
      ctx.fillStyle = '#3e474b';
      ctx.fillRect(cx - trackHalf, cz - 6, trackHalf * 2, 4.4);
      ctx.fillStyle = '#b5b7b5';
      for (const d of [2.7, 5]) ctx.fillRect(cx - trackHalf, cz - d, trackHalf * 2, .34);
      ctx.fillStyle = '#ffce5b';
      for (const dx of railStairs) ctx.fillRect(cx + dx - 1.2, cz - 4, 2.4, 3.2);
      ctx.fillStyle = '#bdec9e';
      for (let i = 0; i < 12; i++) ctx.fillRect(cx - 1.7, cz + 1.4 + i * 1.5, 3.4, 1);
      ctx.font = 'bold 4px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(t('platformExit'), cx - 7, cz + 11);
      ctx.fillStyle = '#8dcff7';
      ctx.fillText(stations.find(s => s !== station).code, cx + 10, cz + 8);
      ctx.fillRect(cx + 9.5, cz, 1, 4);
      ctx.fillText(central.code, cx - 10, cz + 8);
      ctx.fillRect(cx - 10.5, cz, 1, 4);
    } else if (cellar === bunker) {
      ctx.fillStyle = '#696354';
      ctx.fillRect(bunker.x - 3.1, bunker.z - 5.7, 6.2, 11.7);
      ctx.fillStyle = '#bde588';
      for (let i = 0; i < 4; i++) ctx.fillRect(bunker.x - 1, bunker.z + 3 + i * .5, 2, .3);
      ctx.font = 'bold 1.45px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(t('platformExit'), bunker.x + 5.3, bunker.z + 4);
    } else if (cellar) {
      const { x: cx, z: cz } = cellar;
      ctx.fillStyle = '#696354';
      if (cellar.farm) {
        ctx.fillRect(cx - 5, cz - 12, 10, 10);
        ctx.fillRect(cx - 1.25, cz - 2, 2.5, 2);
      } else ctx.fillRect(cx - 5, cz - 10, 10, 10);
      ctx.fillStyle = '#181c1c';
      if (!cellar.farm) for (const side of [-1, 1]) ctx.fillRect(cx + side * 3.25 - 1.75, cz + cellar.bay, 3.5, .45);
      ctx.fillStyle = '#e1bd7e';
      for (let i = 0; i < 8; i++) ctx.fillRect(cx - 1.25, cz + i * .625, 2.5, .45);
      ctx.fillStyle = '#bde588';
      ctx.fillRect(cx - 1.25, cz + 5.25, 2.5, .8);
    } else {
      ctx.fillStyle = '#233c30';
      ctx.beginPath();
      for (const tree of forest.treesNear(x, z, 85)) {
        if (tree.hits >= 3) continue;
        const radius = tree.size * 3.4;
        ctx.moveTo(tree.x + radius, tree.z);
        ctx.arc(tree.x, tree.z, radius, 0, Math.PI * 2);
      }
      ctx.fill();
      const valley = valleyAt(x, z);
      if (valley) {
        drawCreek(ctx, undefined, valley);
        drawFalls(ctx, n => n, [{ x: valley.x, z: valley.z }]);
      }
      if (x > -80 && x < 460 && z > 50 && z < 450) drawCreek(ctx);
      ctx.strokeStyle = '#a09979';
      for (const { path, width } of routes) {
        ctx.lineWidth = width;
        ctx.stroke(path);
      }
      ctx.fillStyle = '#e4c685';
      for (const [cx, cz] of clearings) {
        ctx.beginPath();
        ctx.moveTo(cx - 4, cz + 3);
        ctx.lineTo(cx, cz - 4);
        ctx.lineTo(cx + 4, cz + 3);
        ctx.fill();
      }
      for (const b of buildings) {
        if (Math.abs(x - b.x) > 100 || Math.abs(z - b.z) > 100) continue;
        if (b.police) {
          ctx.fillStyle = '#739dff';
          ctx.fillRect(b.x - 6, b.z - 10, 12, 20);
          ctx.fillStyle = '#0c1828';
          ctx.font = 'bold 9px Arial';
          ctx.fillText('P', b.x - 3, b.z + 3);
          continue;
        }
        if (b.hospital) {
          ctx.fillStyle = '#ae3029';
          ctx.fillRect(b.x - 5, b.z - 5, 10, 10);
          ctx.fillStyle = '#fff';
          ctx.fillRect(b.x - 3, b.z - 1, 6, 2);
          ctx.fillRect(b.x - 1, b.z - 3, 2, 6);
          continue;
        }
        if (b.metro) {
          ctx.fillStyle = '#135777';
          ctx.fillRect(b.x - 8, b.z - 6, 16, 12);
          ctx.fillStyle = 'white';
          ctx.font = 'bold 9px Arial';
          ctx.fillText(b.metro, b.x - 6, b.z + 3);
          continue;
        }
        ctx.fillStyle = b.cellar ? '#89d9db' : b.built ? '#f5a860' : b.enterable ? '#cedb9e' : '#777b73';
        ctx.fillRect(b.x - b.width / 2, b.z - b.depth / 2, b.width, b.depth);
        if (b.cellar) {
          ctx.fillStyle = '#193638';
          for (let i = 0; i < 3; i++) ctx.fillRect(b.x - 2.4, b.z - 2.5 + i * 2, 4.8, 1);
        }
      }
      ctx.fillStyle = '#9be3e5';
      for (const { root } of bicycles) {
        ctx.beginPath();
        ctx.arc(root.position.x, root.position.z, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (!station && !cellar && Math.hypot(x - bunker.x, z - bunker.z) < 78) {
      ctx.translate(bunker.x, bunker.z);
      ctx.strokeStyle = '#18231e';
      ctx.fillStyle = '#ffc36d';
      ctx.lineWidth = 2;
      ctx.save();
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
      ctx.font = 'bold 10px Arial';
      ctx.textAlign = 'center';
      const labelX = Math.max(-32, Math.min(32, (x - bunker.x) * .5));
      const labelY = bunker.z - z < -42 ? 19 : -11;
      ctx.strokeText(t('bunkerLabel'), labelX, labelY);
      ctx.fillText(t('bunkerLabel'), labelX, labelY);
    }
    ctx.restore();
    ctx.strokeStyle = '#c9d3aeaa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 150, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#121b16dd';
    ctx.fillRect(-18, -150, 36, 33);
    ctx.font = 'bold 25px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#efface';
    ctx.fillText(t('north'), 0, -124);
    if (cellar || station) {
      ctx.font = 'bold 20px Arial';
      ctx.fillText(station ? station.code + ' · METRO' : t(cellar === bunker ? 'bunkerLabel' : 'cellar'), 0, 116);
    }
    ctx.translate((x - centerX) * scale, (z - centerZ) * scale);
    ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.lineTo(13, 14);
    ctx.lineTo(0, 8);
    ctx.lineTo(-13, 14);
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#17211e';
    ctx.stroke();
    ctx.fillStyle = '#ffab64';
    ctx.fill();
  };
}
