export const BUILD_TILE = 3;
export const WALL_HEIGHT = 2.55;
export const buildPieces = {
  wall: { cost: 3, height: WALL_HEIGHT, depth: 0.2 },
  doorway: { cost: 4, height: WALL_HEIGHT, depth: 0.2 },
  windowWall: { cost: 3, height: WALL_HEIGHT, depth: 0.2 },
  window: { cost: 1, height: 1.12, depth: 0.12 },
  rail: { cost: 1, height: 0.86, depth: 0.14 },
  stairs: { cost: 5, height: WALL_HEIGHT, depth: BUILD_TILE },
  floor: { cost: 2, height: 0.14, depth: BUILD_TILE },
  roof: { cost: 5, height: 0.19, depth: BUILD_TILE },
  storage: { cost: 6, height: 0.72, depth: 0.85 },
  camp: { cost: 4, height: 0.35, depth: 1.86 },
  annex: { cost: 8, height: 2.68, depth: 3 },
};

export function makePiece(
  { box, addCollider, doorWood, shingles, trim, blanket, windowGlass, batchFurniture },
  group,
  type,
  material,
  collidable = false
) {
  const { height, depth } = buildPieces[type];
  const add = (w, h, d, x, y, z) => {
    const piece = box(w, h, d, material, x, y, z, group);
    if (collidable && type !== 'stairs' && type !== 'window')
      addCollider(piece, type === 'roof' || type === 'floor');
    else piece.castShadow = false;
    return piece;
  };
  if (type === 'annex') {
    const beam = collidable ? doorWood : material;
    add(3, 0.14, 3, 0, 0.07, 0);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) add(0.14, 2.54, 0.14, side * 1.41, 1.41, end * 1.41);
      box(0.16, 0.2, 3, beam, side * 1.41, 2.57, 0, group);
      for (const end of [-1, 1]) {
        box(0.66, 0.11, 0.13, beam, side * 1.18, 2.3, end * 1.41, group).rotation.z = side * 0.78;
      }
    }
    add(3, 0.13, 3, 0, 2.69, 0);
    for (let i = 0; i < 8; i++)
      box(0.36, 0.055, 3.02, collidable ? shingles : material, (i - 3.5) * 0.375, 2.78, 0, group);
    if (collidable) batchFurniture(group);
  } else if (type === 'camp') {
    add(0.88, 0.16, 1.86, 0, 0.08, 0);
    box(0.74, 0.13, 0.38, collidable ? trim : material, 0, 0.225, -0.66, group);
    box(0.86, 0.09, 1.14, collidable ? blanket : material, 0, 0.2, 0.34, group);
    for (const z of [0.05, 0.65]) box(0.87, 0.02, 0.055, collidable ? trim : material, 0, 0.25, z, group);
    if (collidable) batchFurniture(group);
  } else if (type === 'storage') {
    add(1.29, height, depth, 0, height / 2, 0);
    add(0.17, 0.19, 0.09, 0, 0.54, 0.46);
  } else if (type === 'stairs') {
    for (let i = 0; i < 14; i++) {
      const run = i === 13 ? 0.79 : 0.17;
      add(3, 0.16, run, 0, ((i + 1) * height) / 14 - 0.08, 1.5 - i * 0.17 - run / 2);
    }
    for (const x of [-1.28, 1.28]) {
      const beam = box(0.17, 0.22, 3.35, material, x, 1.13, 0.38, group);
      beam.rotation.x = 0.82;
    }
    if (collidable) batchFurniture(group);
  } else if (type === 'window') {
    for (const side of [-1, 1]) {
      add(0.09, height, depth, side * 0.905, 1.53, 0);
      add(1.72, 0.09, depth, 0, 1.53 + side * 0.515, 0);
    }
    add(0.06, 0.94, depth, 0, 1.53, 0);
    add(1.72, 0.055, depth, 0, 1.57, 0);
    add(2.06, 0.075, 0.37, 0, 0.95, 0);
    const glass = box(
      1.9,
      1.12,
      collidable ? 0.024 : 0.24,
      collidable ? windowGlass : material,
      0,
      1.53,
      0,
      group
    );
    glass.castShadow = false;
    return glass;
  } else if (type === 'windowWall') {
    add(3, 0.97, depth, 0, 0.485, 0);
    add(3, 0.46, depth, 0, height - 0.23, 0);
    for (const side of [-1, 1]) add(0.55, 1.12, depth, side * 1.225, 1.53, 0);
  } else if (type === 'doorway') {
    for (const side of [-1, 1]) add(0.79, height, depth, side * 1.105, height / 2, 0);
    add(1.42, 0.45, depth, 0, height - 0.225, 0);
  } else {
    add(BUILD_TILE, height, depth, 0, height / 2, 0);
  }
}

const buildIcons = {
  wall: 'M3 4H25V24H3ZM3 9H25M3 14H25M3 19H25M7 4V24M21 4V24',
  doorway: 'M3 24V4H25V24H3ZM9 24V8H19V24M15 16H17',
  windowWall: 'M3 4H25V24H3ZM7 9H21V18H7ZM3 21H25M3 6H25',
  window: 'M4 4H24V23H4ZM14 4V23M4 13H24M2 25H26',
  rail: 'M3 9H25M3 16H25M5 7V23M23 7V23M11 9V16M17 9V16',
  stairs: 'M2 23H26V4H20V9H14V14H8V19H2ZM8 19H26M14 14H26M20 9H26',
  floor: 'M2 15L14 8L26 15L14 22ZM2 15V18L14 25L26 18V15M6 13L18 20M10 10L22 17',
  annex: 'M2 24H26M5 24V10M23 24V10M2 10L14 4L26 10H2Z',
  camp: 'M7 4H21V25H7ZM7 11H21M10 7H18M10 20H18',
  storage: 'M2 7H26V23H2ZM2 12H26M7 7V23M21 7V23M12 11H16V15H12Z',
  roof: 'M2 16L12 6H18L26 16H2ZM6 16V21H22V16M10 16L17 6M15 16L20 10',
};
export function buildIcon(type) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 28 28');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', buildIcons[type]);
  svg.append(path);
  return svg;
}
