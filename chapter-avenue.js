import * as T from 'three';

// The avenue uses its own seed so decorating it never shifts the chapter's solid scenery.
const pi = Math.PI;
function randomSource(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// Low frequency stains and frost damage, then aggregate at the individual texel scale.
// Drawing in metres keeps the road paint aligned with traffic, barriers and drains.
function asphalt(painted, rand, sideStreet = false) {
  const scale = 48;
  const width = sideStreet ? 8 : 16;
  const depth = sideStreet ? 24 : 80;
  return painted(width * scale, depth * scale, (c, w, h) => {
    c.fillStyle = '#555556';
    c.fillRect(0, 0, w, h);
    const noise = document.createElement('canvas');
    const pencil = noise.getContext('2d');
    for (const cell of [120, 35, 8]) {
      noise.width = Math.ceil(w / cell);
      noise.height = Math.ceil(h / cell);
      const pixels = pencil.createImageData(noise.width, noise.height);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const value = Math.floor(rand() * 170);
        pixels.data.set([value, value, value, 255], i);
      }
      pencil.putImageData(pixels, 0, 0);
      c.globalAlpha = 0.21;
      c.drawImage(noise, 0, 0, w, h);
    }
    c.globalAlpha = 1;
    c.scale(scale, scale);
    c.translate(width / 2, depth - 8);
    const start = 8 - depth;
    function stain(x, z, rx, rz, rgb, rotation = 0) {
      c.save();
      c.translate(x, z);
      c.rotate(rotation);
      c.scale(rx, rz);
      const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      gradient.addColorStop(0, 'rgba(' + rgb + ',0.72)');
      gradient.addColorStop(1, 'rgba(' + rgb + ',0)');
      c.fillStyle = gradient;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    for (let i = 0; i < depth * 3; i++) {
      const x = (rand() - 0.5) * width,
        z = rand() * depth + start;
      stain(x, z, rand() * 2 + 0.1, rand() * 3 + 0.12, i % 3 ? '57,53,43' : '112,106,94', rand() * pi);
    }
    for (const side of [-1, 1]) {
      c.fillStyle = '#39332f60';
      c.fillRect((side * width) / 4 - 0.5, start, 1, depth);
      c.fillStyle = '#ecdabe';
      c.fillRect(side * (width / 2 - 0.82) - 0.06, start, 0.12, depth);
      c.fillStyle = '#e6ae4d';
      for (let z = sideStreet ? start : -56; z < (sideStreet ? 8 : -5); z += 6) {
        c.fillRect(side * 0.13 - 0.055, z, 0.11, 4.2);
      }
      const edge = side * (width / 2 - 0.25);
      for (let i = 0; i < depth * 3; i++) {
        stain(
          edge + rand() - 0.5,
          start + rand() * depth,
          1.08 * rand() + 0.18,
          rand() * 2 + 0.32,
          i % 3 ? '47,43,32' : '82,87,41'
        );
      }
    }
    if (!sideStreet) {
      // The cross street just short of the gate breaks both outside lines.
      for (const side of [-1, 1]) {
        c.fillStyle = '#56554f';
        c.fillRect(side * 7.12 - 0.88, -67.5, 1.76, 8);
      }
      for (const z of [-3, -62]) {
        c.fillStyle = '#ded9bd';
        for (let i = -6; i <= 6; i++) c.fillRect(i - 0.27, z - 1.84, 0.54, 3.68);
        c.fillRect(-7, z + 2.35, 14, 0.22);
      }
      // Worn evacuation stencils, wheel marks and oil leaked beneath the stalled vehicles.
      for (const [x, z] of [
        [3.5, -8.8],
        [-3.4, -20],
        [3.3, -45.5],
        [1.75, 1.15],
      ]) {
        c.fillStyle = '#e7d6a5';
        c.beginPath();
        c.moveTo(x, z - 1.5);
        c.lineTo(x + 0.76, z + 0.2);
        c.lineTo(x + 0.19, z - 0.08);
        c.lineTo(x + 0.19, z + 1.36);
        c.lineTo(x - 0.19, z + 1.36);
        c.lineTo(x - 0.19, z - 0.08);
        c.lineTo(x - 0.76, z + 0.2);
        c.fill();
      }
      c.fillStyle = '#eac578';
      c.textAlign = 'center';
      c.font = '900 100px Arial';
      c.save();
      c.scale(0.013, 0.022);
      c.fillText('EVAC', 3.3 / 0.013, -41.3 / 0.022);
      c.restore();
      for (const [x, z] of [
        [-4.4, -7],
        [2.94, -18],
        [-2.28, -30],
        [5.2, -37],
        [-5.4, -48],
        [3.8, -52],
      ]) {
        stain(x, z, 1.9, 3.8, '15,16,16');
        stain(x + 0.42, z + 1.74, 0.94, 1.9, '27,25,26');
        for (const side of [-1, 1]) {
          for (let i = 0; i < 7; i++) {
            c.beginPath();
            const p = x + side * 0.92 + i * 0.032;
            c.moveTo(p, z);
            c.quadraticCurveTo(p, z + 3.6, p + 1, z + 6.6);
            c.strokeStyle = i % 2 ? '#17141136' : '#1714111a';
            c.lineWidth = 0.035;
            c.stroke();
          }
        }
      }
      for (const side of [-1, 1]) {
        for (let z = -55; z <= 5; z += 12) {
          const x = side * 7.5;
          c.fillStyle = '#322e24';
          c.fillRect(x - 0.26, z, 0.52, 0.86);
          c.fillStyle = '#81775f';
          for (let i = 0; i < 11; i++) c.fillRect(x - 0.24, z + 0.04 + i * 0.076, 0.48, 0.03);
        }
      }
    }
    function fracture(x, z, heading, n, size) {
      const path = new Path2D();
      path.moveTo(x, z);
      for (let j = 0; j < n; j++) {
        heading += rand() * 0.82 - 0.41;
        x += Math.cos(heading) * (0.06 + rand() * 0.19);
        z += Math.sin(heading) * (0.06 + rand() * 0.2);
        path.lineTo(x, z);
        if (n > 11 && rand() < 0.11) fracture(x, z, heading + 1.1, 8, size * 0.5);
      }
      for (const [color, factor] of [
        ['#35261938', 5],
        ['#251e19cb', 1],
      ]) {
        c.strokeStyle = color;
        c.lineWidth = size * factor;
        c.stroke(path);
      }
    }
    for (let i = 0; i < depth * 2; i++) {
      fracture(
        (rand() - 0.5) * width,
        start + rand() * depth,
        rand() * 2 * pi,
        6 + rand() * 24,
        0.014 + 0.036 * rand()
      );
    }
    c.resetTransform();
    const surface = c.getImageData(0, 0, w, h);
    const p = surface.data;
    let seed = 1824;
    for (let i = 0; i < p.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      const grain = (seed >>> 24) - 128;
      const wear = p[i] > 150 && grain < -70;
      for (let j = i; j < i + 3; j++) p[j] = (wear ? 104 : p[j]) + grain * 0.154;
    }
    c.putImageData(surface, 0, 0);
  });
}

export function apron(scene, painted) {
  const map = asphalt(painted, randomSource(281));
  map.repeat.y = 32 / 80;
  const mesh = new T.Mesh(new T.PlaneGeometry(16, 32), new T.MeshStandardMaterial({ map, roughness: 0.89 }));
  mesh.rotation.x = -pi / 2;
  mesh.position.set(0, 0, -8);
  mesh.receiveShadow = true;
  scene.add(mesh);
}
