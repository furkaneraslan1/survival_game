// Store edits by region. Generated geometry, textures and unmodified loot never leave the browser.
export function captureWorld({ player, vehicles, structures, history, loot, trees, chests, doors, population }) {
  const save = {
    version: 1, player: structuredClone(player),
    vehicles: vehicles.map(b => [b.root.position.x, b.root.position.z, b.yaw]),
    construction: history.map(({key, cost, previous}) => previous ? {key, cost, previous} : {key, cost}),
  };
  function region({x,z}) {
    const key = 'region:' + Math.floor(x / 128) + ':' + Math.floor(z / 128);
    return save[key] ??= {};
  }
  function record(at, kind, data) {
    (region(at)[kind] ??= []).push(data);
  }
  const doorState = d => d && [d.open, d.swing ?? 1, d.strength || 0, d.hits || 0];
  for (const piece of structures.values()) {
    const { type, key, x, y, z, rotation, level, base, dx, dz, pier, rx, rz } = piece;
    record(piece, 'pieces', { type, key, x, y, z, rotation: rotation || 0, level, base, dx, dz, pier, rx, rz,
      contents: piece.chest?.contents.slice(), leaf: doorState(piece.door) });
  }
  trees.forEach((tree, i) => { if (tree.hits) record(tree, 'trees', [i, tree.hits]); });
  loot.forEach((item, i) => { if (item.taken) record(item.mesh.position, 'loot', i); });
  doors.forEach((door, i) => {
    if (door.open || door.strength || door.hits) record({x:door.front, z:door.z}, 'doors', [i, doorState(door)]);
  });
  chests.forEach((chest, i) => {
    if (!chest.built && (chest.salvaged || JSON.stringify(chest.contents) !== JSON.stringify(chest.initial)))
      record(chest.group.position, 'chests', [i, chest.contents.slice(), !!chest.salvaged]);
  });
  population.forEach((site, i) => { if (site.dead) record(site, 'dead', i); });
  return save;
}

export function restoreWorld(save, game) {
  if (save.version !== 1 || !save.player) throw Error('Unsupported world version');
  const parts = Object.entries(save).filter(([key]) => key.startsWith('region:')).map(([, part]) => part);
  for (const section of parts) {
    for (const [i, hits] of section.trees || []) game.tree(i, hits);
    for (const i of section.loot || []) game.loot[i].taken = true;
    for (const i of section.dead || []) game.population[i].dead = true;
    for (const [i, contents, salvaged] of section.chests || [])
      Object.assign(game.chests[i], {contents: contents.slice(), salvaged});
    for (const [i, state] of section.doors || []) game.door(game.doors[i], state);
  }
  for (const section of parts) {
    for (const {contents, leaf, ...site} of section.pieces || []) {
      const piece = game.build(site, save.construction);
      if (contents) piece.chest.contents = contents.slice();
      if (leaf) game.door(piece.door, leaf);
    }
  }
  for (const [i, pose] of save.vehicles.entries()) game.park(i, ...pose);
  game.history.push(...save.construction);
  return save.player;
}
