import * as T from 'three';
import { landmarks } from './atlas/geography.mjs';
import { roadSegments, heightAt, meshHeight } from './county-land.mjs';

// Each band runs the length of the texture. A 12 m repeat lines up the paint,
// slab joints and tyre tracks without requiring separate decal meshes.
const lane = [0, 768],
  crossing = [768, 384],
  trail = [1152, 256],
  walk = [1408, 128];
const width = 1536,
  height = 768;

function roadMap() {
  const pixels = new Uint8Array(width * height * 4);
  let seed = 83902;
  const random = () => (seed = Math.imul(48271, seed) >>> 0) / 4294967296;
  const fleck = Float32Array.from({ length: 128 * 128 }, () => random() - 0.5);
  function noise(x, y, period) {
    const a = Math.floor(x / period),
      b = Math.floor(y / period);
    const f = x / period - a,
      g = y / period - b;
    const i = b * 128 + a,
      j = ((b + 1) % (height / period)) * 128 + a;
    return (fleck[i] * (1 - f) + fleck[i + 1] * f) * (1 - g) + (fleck[j] * (1 - f) + fleck[j + 1] * f) * g;
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x);
      const patch = noise(x, y, 96) * 25 + noise(x, y, 16) * 21;
      const grain = (random() - 0.5) * 39 + patch;
      let r, g, b;
      if (x < trail[0]) {
        const u = x < crossing[0] ? x / lane[1] : (x - crossing[0]) / crossing[1];
        const d = Math.abs(u - 0.5);
        const tracks = Math.abs(Math.abs(d - 0.25) - 0.115);
        const edge = Math.max(0, d - 0.41) * 230;
        const grey = 83 + grain - 12 * Math.max(0, 1 - tracks * 24);
        r = grey + edge;
        g = grey + edge * 0.65;
        b = grey * 0.97;
        if (x < crossing[0] && grain > -16 && random() > 0.045) {
          if (d > 0.422 && d < 0.438) {
            r = 196 + grain;
            g = 189 + grain;
            b = 168 + grain;
          } else if (d < 0.0105 && y % 384 < 195) {
            r = 207 + grain;
            g = 155 + grain;
            b = 69 + grain;
          }
        }
      } else if (x < walk[0]) {
        const d = Math.abs((x - trail[0]) / trail[1] - 0.5 + patch * 0.0015);
        const rut = Math.min(1, Math.abs(d - 0.28) * 7);
        r = 151 - rut * 31 + grain;
        g = 123 - rut * 14 + grain;
        b = 85 - rut * 17 + grain;
      } else {
        const u = x - walk[0];
        const joint = u === 16 || u === 17 || y % 128 < 2;
        const grey = (joint ? 80 : u < 16 ? 181 : 151) + grain * 0.6;
        r = grey;
        g = grey - 4;
        b = grey - 15;
      }
      pixels[i] = r;
      pixels[i + 1] = g;
      pixels[i + 2] = b;
      pixels[i + 3] = 255;
    }
  }
  // Wandering tar seams and occasional branches. Wrap vertically at the repeat.
  for (let i = 0; i < 53; i++) {
    let x = random() * trail[0],
      y = random() * height,
      angle = random() * 6.28;
    const length = 30 + random() * 190;
    for (let j = 0; j < length; j++) {
      if (x < 0 || x >= trail[0]) break;
      const p = 4 * (Math.floor(x) + width * Math.floor(y));
      for (let k = p; k < p + 3; k++) pixels[k] *= 0.48;
      angle += (random() - 0.5) * 0.85;
      x += Math.cos(angle);
      y = (y + Math.sin(angle) + height) % height;
    }
  }
  const map = new T.DataTexture(pixels, width, height);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// Clip convex geometry against a half plane, keeping the positive side.
function clip(points, a, b, c) {
  const out = [];
  let p = points.at(-1);
  if (!p) return out;
  let d = a * p[0] + b * p[1] + c;
  for (const q of points) {
    const e = a * q[0] + b * q[1] + c;
    if ((e > 0 && d < 0) || (d > 0 && e < 0)) {
      const t = d / (d - e);
      out.push([b === 0 ? -c / a : p[0] + (q[0] - p[0]) * t, a === 0 ? -c / b : p[1] + (q[1] - p[1]) * t]);
    }
    if (e >= 0) out.push(q);
    p = q;
    d = e;
  }
  return out;
}

// Clip the same ribbon to the two terrain triangles in every affected cell.
// Adjacent chunks meet exactly and no road bridges over a dip in the ground.
function groundProjector({ x, z, size }, step) {
  const cells = size / step,
    stride = cells + 1;
  const samples = new Float64Array(stride * stride).fill(NaN);
  function y(i, j) {
    const k = j * stride + i;
    if (Number.isNaN(samples[k])) samples[k] = heightAt(x + step * i, z + step * j);
    return samples[k];
  }
  return (poly, emit) => {
    const zz = poly.map((p) => p[1]);
    const start = Math.max(0, Math.floor((Math.min(...zz) - z) / step));
    const end = Math.min(cells, Math.ceil((Math.max(...zz) - z) / step));
    for (let j = start; j < end; j++) {
      const az = z + j * step;
      const strip = clip(clip(poly, 0, 1, -az), 0, -1, az + step);
      if (strip.length < 3) continue;
      const xx = strip.map((p) => p[0]);
      const left = Math.max(0, Math.floor((Math.min(...xx) - x) / step));
      const right = Math.min(cells, Math.ceil((Math.max(...xx) - x) / step));
      for (let i = left; i < right; i++) {
        const ax = x + i * step;
        const cell = clip(clip(strip, 1, 0, -ax), -1, 0, ax + step);
        if (cell.length < 3) continue;
        const a = y(i, j),
          b = y(i + 1, j),
          c = y(i, j + 1),
          d = y(i + 1, j + 1);
        emit(
          clip(cell, -1, -1, ax + az + step),
          (px, pz) => a + ((px - ax) * (b - a) + (pz - az) * (c - a)) / step
        );
        emit(
          clip(cell, 1, 1, -ax - az - step),
          (px, pz) => d + ((px - ax - step) * (d - c) + (pz - az - step) * (d - b)) / step
        );
      }
    }
  };
}

// Cut out small unmarked aprons where the roads meet. Ordinary bends share
// a mitred end face so the pavement and edges meet on both sides.
function plan() {
  const runs = [];
  let previous;
  for (const segment of roadSegments) {
    const { ax, az, bx, bz, id } = segment;
    const length = Math.hypot(bx - ax, bz - az);
    if (!length) continue;
    const dx = (bx - ax) / length,
      dz = (bz - az) / length;
    const run = { ...segment, length, dx, dz, offset: 0, start: 0, end: 0, gaps: [] };
    if (previous?.id === id && previous.bx === ax && previous.bz === az) {
      run.offset = previous.offset + previous.length;
      const dot = dx * previous.dx + dz * previous.dz;
      if (dot > -0.65) {
        const turn = previous.dx * dz - previous.dz * dx;
        run.start = turn / (1 + dot);
        previous.end = -run.start;
      }
    }
    previous = run;
    runs.push(run);
  }
  for (const a of runs) {
    for (const b of runs) {
      if (b.kind === 'trail' || a === b) continue;
      if (a.id === b.id && (a.offset + a.length === b.offset || b.offset + b.length === a.offset)) continue;
      const cross = a.dx * b.dz - a.dz * b.dx;
      if (Math.abs(cross) < 0.001) continue;
      const rx = b.ax - a.ax,
        rz = b.az - a.az;
      const ta = (rx * b.dz - rz * b.dx) / cross,
        tb = (rx * a.dz - rz * a.dx) / cross;
      if (ta < -0.01 || ta > a.length + 0.01 || tb < -0.01 || tb > b.length + 0.01) continue;
      const clearance = a.kind === 'trail' ? -0.5 : 2.5;
      const radius = Math.min(22, (b.width * 0.5 + clearance) / Math.abs(cross));
      a.gaps.push([Math.max(0, ta - radius), Math.min(a.length, ta + radius)]);
    }
  }
  return runs;
}

function batch(group, material, name) {
  const positions = [],
    uv = [],
    colors = [],
    indices = [];
  function vertex(x, y, z, u, v, r, g, b) {
    positions.push(x, y, z);
    if (material.map) uv.push(u, v);
    colors.push(r, g, b);
  }
  function face(count) {
    const first = positions.length / 3 - count;
    for (let i = 1; i < count - 1; i++) indices.push(first, first + i, first + i + 1);
  }
  function finish() {
    if (!indices.length) return;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    if (material.map) geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { vertex, face, finish };
}

function bollard(batch, run, x, y, z) {
  const { dx, dz } = run;
  const add = (i, h, color) => {
    const a = i === 0 || i === 3 ? -0.049 : 0.049;
    const b = i < 2 ? -0.075 : 0.075;
    batch.vertex(x + dx * a - dz * b, y + h, z + dz * a + dx * b, 0, 0, ...color);
  };
  const chalk = [0.61, 0.58, 0.49],
    black = [0.036, 0.034, 0.032];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const panel = (bottom, top, color) => {
      add(i, bottom, color);
      add(j, bottom, color);
      add(j, top, color);
      add(i, top, color);
      batch.face(4);
    };
    panel(-0.2, 0.6, chalk);
    panel(0.6, 0.7, black);
    panel(0.7, 0.83, i % 2 ? [0.91, 0.24, 0.026] : black);
    panel(0.83, 0.92, black);
    panel(0.92, 0.99, chalk);
  }
  for (let i = 3; i >= 0; i--) add(i, 0.99, chalk);
  batch.face(4);
}

function inTown(x, z) {
  return landmarks.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 210 ** 2);
}

export function createRoads() {
  const runs = plan();
  const paving = new T.MeshStandardMaterial({
    map: roadMap(),
    vertexColors: true,
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const concrete = new T.MeshLambertMaterial({ vertexColors: true });

  function build(group, bounds, detail) {
    const { x, z, size } = bounds;
    const step = detail ? 4 : 2;
    const surface = batch(group, paving, 'County roads');
    const posts = batch(group, concrete, 'Road reflectors');
    let project;
    for (const run of runs) {
      const { ax, az, bx, bz, dx, dz, length, kind, offset, gaps } = run;
      const half = run.width * 0.5;
      const pad = (half + 2.2) * 2.5;
      if (
        Math.max(ax, bx) < x - pad ||
        Math.min(ax, bx) > x + size + pad ||
        Math.max(az, bz) < z - pad ||
        Math.min(az, bz) > z + size + pad
      )
        continue;
      project ??= groundProjector(bounds, step);
      const dirt = kind === 'trail';
      const lift = dirt ? 0.012 : kind === 'journey' ? 0.032 : 0.022;
      const point = (t, lateral) => {
        const miter = t === 0 ? run.start : t === length ? run.end : 0;
        const along = t + miter * lateral;
        return [ax + dx * along - dz * lateral, az + dz * along + dx * lateral];
      };
      function lay(poly, low, high, band, y1 = 0, y2 = 0, shade = 1) {
        project(poly, (face, ground) => {
          if (face.length < 3) return;
          // Grid corners can clip down to a single vertex at GPU precision.
          // Drop the collapsed edges before triangulating and computing normals.
          let previous = face.at(-1),
            count = 0;
          for (const point of face) {
            const u = Math.fround(point[0]),
              v = Math.fround(point[1]);
            if (Math.fround(previous[0]) === u && Math.fround(previous[1]) === v) continue;
            if (count > 1) {
              const a = face[0];
              const cross =
                (Math.fround(a[0]) - u) * (Math.fround(previous[1]) - v) -
                (Math.fround(a[1]) - v) * (Math.fround(previous[0]) - u);
              if (cross === 0) count--;
            }
            face[count++] = point;
            previous = point;
          }
          if (count < 3) return;
          face.length = count;
          for (const [px, pz] of face) {
            const across = ((pz - az) * dx - (px - ax) * dz - low) / (high - low);
            const distance = (px - ax) * dx + (pz - az) * dz;
            const u = band === walk && low < 0 ? 1 - across : across;
            const y = ground(px, pz) + lift + y1 + (y2 - y1) * across;
            surface.vertex(
              px,
              y,
              pz,
              (band[0] + 1 + u * (band[1] - 2)) / width,
              (distance + offset) / 12,
              shade,
              shade,
              shade
            );
          }
          surface.face(face.length);
        });
      }
      function ribbon(start, end, low, high, ...paint) {
        lay([point(start, low), point(start, high), point(end, high), point(end, low)], low, high, ...paint);
      }

      // Round off junctions at the end of one road where the next leaves
      // at a different angle. Recess the cap slightly beneath both surfaces.
      if (!dirt)
        for (const t of [0, length]) {
          if (!gaps.some((gap) => gap.includes(t))) continue;
          const apron = Array.from({ length: 20 }, (_, i) => {
            const angle = (-Math.PI * i) / 10;
            return [ax + dx * t + half * Math.cos(angle), az + dz * t + half * Math.sin(angle)];
          });
          lay(apron, -half, half, crossing, -0.005, -0.005);
        }

      // Only the shoulders change within a town. Keep the centreline's UV
      // continuous even when cuts are added for the start or end of a district.
      const cuts = [0, length, ...gaps.flat()];
      if (!dirt)
        for (const town of landmarks) {
          const rx = town.x - ax,
            rz = town.z - az;
          const mid = rx * dx + rz * dz;
          const extent = Math.sqrt(210 ** 2 - (rx * dz - rz * dx) ** 2);
          for (const t of [mid - extent, mid + extent]) if (t > pad && t < length - pad) cuts.push(t);
        }
      cuts.sort((a, b) => a - b);
      for (let i = 1; i < cuts.length; i++) {
        const start = cuts[i - 1],
          end = cuts[i],
          mid = (start + end) / 2;
        if (end - start < 0.001) continue;
        const junction = gaps.some(([a, b]) => mid >= a && mid <= b);
        if (dirt && junction) continue;
        const urban = !dirt && inTown(ax + dx * mid, az + dz * mid);
        ribbon(start, end, -half, half, dirt ? trail : junction ? crossing : lane);
        if (junction && urban && end - start >= 6) {
          // Keep the crossing within the approach, clear of the through lanes.
          for (const edge of [start, end]) {
            if (edge < 1 || edge > length - 1) continue;
            const from = edge === start ? edge : edge - 2.1;
            for (let a = 0.2; a < half - 0.7; a += 0.84) {
              for (const sign of [-1, 1]) {
                const lo = sign > 0 ? a : -a - 0.43;
                ribbon(from, from + 2.1, lo, lo + 0.43, crossing, 0.006, 0.006, 4.65);
              }
            }
          }
        }
        if (junction || dirt) continue;
        if (urban) {
          // Sloped kerbs and a recessed gutter give the pavements a profile.
          for (const side of [-1, 1]) {
            const band = (a, b, lo, hi, shade) =>
              side < 0
                ? ribbon(start, end, -half - b, -half - a, walk, hi, lo, shade)
                : ribbon(start, end, half + a, half + b, walk, lo, hi, shade);
            band(0, 0.09, 0, 0.13, 0.63);
            band(0.09, 1.94, 0.13, 0.13, 1);
            band(1.94, 2.02, 0.13, -0.05, 0.48);
          }
        } else if (!detail) {
          for (let t = 12 + 24 * Math.ceil((offset + start - 10) / 24) - offset; t < end - 2; t += 24) {
            for (const side of [-1, 1]) {
              const [px, pz] = point(t, (half + 0.84) * side);
              if (px < x || px >= x + size || pz < z || pz >= z + size) continue;
              bollard(posts, run, px, meshHeight(px, pz, step), pz);
            }
          }
        }
      }
    }
    surface.finish();
    posts.finish();
  }
  function dispose() {
    paving.map.dispose();
    paving.dispose();
    concrete.dispose();
  }
  return { build, dispose };
}
