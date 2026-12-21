export const columns = 5;
export const pageSize = columns * 9;
export const stackLimit = 10;

// Keep the original flat list for weapons, chests and save compatibility.
// Each entry has a cell number. Entries in the same cell form one stack.
export function createInventory(capacity, isWeapon) {
  const items = [];
  const positions = [];
  const shortcuts = [null, null];

  function cells() {
    const grid = Array(capacity()).fill(null);
    items.forEach((type, i) => {
      const slot = positions[i];
      const stack = grid[slot] ??= { type, index: i, count: 0 };
      stack.count++;
    });
    return grid;
  }

  function available(type) {
    const grid = cells();
    if (!isWeapon(type)) {
      const stack = grid.findIndex(cell => cell?.type === type && cell.count < stackLimit);
      if (stack !== -1) return stack;
    }
    return grid.indexOf(null);
  }

  function add(type) {
    const slot = available(type);
    if (slot < 0) return false;
    items.push(type);
    positions.push(slot);
    return true;
  }

  function remove(index) {
    const type = items[index];
    if (!type) return;
    items.splice(index, 1);
    positions.splice(index, 1);
    if (!items.includes(type)) {
      shortcuts.forEach((value, i) => {
        if (value === type) shortcuts[i] = null;
      });
    }
  }

  function move(from, to) {
    const grid = cells();
    const source = grid[from], target = grid[to];
    if (!source || from === to || target === undefined) return;
    if (target?.type === source.type && !isWeapon(source.type)) {
      let space = stackLimit - target.count;
      positions.forEach((slot, i) => {
        if (slot === from && space > 0) {
          positions[i] = to;
          space--;
        }
      });
      return;
    }
    positions.forEach((slot, i) => {
      if (slot === from) positions[i] = to;
      else if (slot === to) positions[i] = from;
    });
  }

  function bind(key, type) {
    if (type && (isWeapon(type) || !items.includes(type))) return;
    const previous = shortcuts.indexOf(type);
    if (previous >= 0) shortcuts[previous] = null;
    shortcuts[key] = type || null;
  }

  function save() {
    return { positions: [...positions], shortcuts: [...shortcuts] };
  }

  function restore(list = [], layout) {
    items.length = positions.length = 0;
    shortcuts.fill(null);
    // Accept old saves without a layout, and repair invalid placements.
    list.forEach((type, index) => {
      const slot = layout?.positions?.[index];
      const current = cells()[slot];
      if (Number.isInteger(slot) && slot >= 0 && slot < capacity() &&
          (!current || (current.type === type && !isWeapon(type) && current.count < stackLimit))) {
        items.push(type);
        positions.push(slot);
      } else if (!add(type)) {
        throw new Error('Saved items exceed backpack capacity');
      }
    });
    shortcuts.forEach((_, key) => bind(key, layout?.shortcuts?.[key]));
  }

  return { items, shortcuts, cells, available, add, remove, move, bind, save, restore };
}
