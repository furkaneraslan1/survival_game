import { t } from './language.js';
import { columns, pageSize } from './inventory.mjs';

export function createInventoryPanel({ bag, items, itemImage, state, isWeapon, canUse, equipWeapon, useSupply, resumeGame }) {
  const el = id => document.getElementById(id);
  const panel = el('inventory-view');
  const grid = el('inventory-slots');
  const pages = Array.from(el('bag-pages').children);
  const hand = el('hand-slot'), pack = el('bag-slot');
  const quick = Array.from(panel.querySelectorAll('[data-quick]'));
  const tip = el('item-tip'), use = el('use-item');
  const status = el('selected-item');
  let page = 0, selected = null, dragging = null;
  let cells = [];
  const first = () => page * pageSize;
  const isHeld = cell => cell && cell.type === state().equipped && cell.index === bag.items.indexOf(cell.type);
  const hideTip = () => { tip.hidden = true; };

  function refreshShortcuts() {
    const hud = el('quick-supplies');
    hud.replaceChildren();
    bag.shortcuts.forEach((type, key) => {
      if (!type) return;
      const slot = document.createElement('div');
      const label = document.createElement('kbd');
      label.textContent = 5 + key;
      const count = bag.items.filter(value => value === type).length;
      slot.append(label, itemImage(type), '×' + count);
      slot.setAttribute('aria-label', (5 + key) + ' · ' + t(type) + ' × ' + count);
      hud.append(slot);
    });
  }

  function showTip(button, name, effect, hint) {
    if (dragging !== null) return;
    tip.children[0].textContent = name;
    tip.children[1].textContent = effect;
    tip.children[2].textContent = hint;
    tip.hidden = false;
    const rect = panel.getBoundingClientRect();
    const anchor = button.getBoundingClientRect();
    const left = rect.left - tip.offsetWidth - 10;
    const right = rect.right + 10;
    const x = left > 4 ? left : right + tip.offsetWidth < innerWidth ? right :
      Math.max(4, Math.min(innerWidth - tip.offsetWidth - 4, anchor.left - 60));
    const top = left <= 4 && right + tip.offsetWidth >= innerWidth && anchor.top > tip.offsetHeight + 10
      ? anchor.top - tip.offsetHeight - 6 : anchor.bottom + 5;
    tip.style.left = x + 'px';
    tip.style.top = Math.min(innerHeight - tip.offsetHeight - 5, top) + 'px';
  }

  function tooltip(button, getText) {
    const show = () => {
      const text = getText();
      if (text) showTip(button, ...text);
      else hideTip();
    };
    button.onmouseenter = show;
    button.onmouseleave = hideTip;
    button.onfocus = () => { if (button.matches(':focus-visible')) show(); };
    button.onblur = hideTip;
  }

  function action(cell) {
    if (isWeapon(cell.type)) return isHeld(cell) ? 'Unequip' : 'Equip';
    if (!canUse(cell.type)) return 'Full';
    return items[cell.type].wood ? 'Salvage' : 'Use';
  }

  function detail() {
    const cell = cells[selected];
    status.textContent = cell ? t(cell.type) : 'Drag to move · Right-click to use';
    use.hidden = !cell;
    if (cell) {
      use.textContent = action(cell);
      use.disabled = !isWeapon(cell.type) && !canUse(cell.type);
    }
    for (const [i, button] of Array.from(grid.children).entries()) {
      button.setAttribute('aria-pressed', String(first() + i === selected));
    }
  }

  function drawItem(button, type, count = 1) {
    button.querySelector('img')?.remove();
    button.querySelector('b')?.remove();
    if (!type) return;
    button.append(itemImage(type));
    if (count > 1) {
      const amount = document.createElement('b');
      amount.textContent = count;
      button.append(amount);
    }
  }

  function render() {
    hideTip();
    cells = bag.cells();
    const { survivor, equipped, backpack, wood } = state();
    if (first() >= cells.length) page = 0;
    if (!cells[selected] || Math.floor(selected / pageSize) !== page) selected = null;
    el('doll-name').textContent = survivor.name;
    el('bag-wood').textContent = wood;
    el('slot-count').textContent = cells.filter(Boolean).length + ' / ' + cells.length;
    drawItem(hand, equipped);
    drawItem(pack, backpack);
    hand.setAttribute('aria-label', equipped ? 'Unequip ' + t(equipped) : 'Weapon slot');
    pack.setAttribute('aria-label', backpack ? t(backpack) : t('bagNone'));
    quick.forEach((button, i) => {
      const type = bag.shortcuts[i];
      drawItem(button, type, bag.items.filter(value => value === type).length);
      button.setAttribute('aria-label', 'Quick slot ' + (5 + i) + (type ? ' · ' + t(type) : ''));
    });
    pages.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === page));
      button.setAttribute('aria-disabled', String(i * pageSize >= cells.length));
      button.setAttribute('aria-label', 'Page ' + (i + 1));
    });
    Array.from(grid.children).forEach((button, i) => {
      const cell = cells[first() + i];
      drawItem(button, cell?.type, cell?.count);
      button.draggable = !!cell;
      button.classList.toggle('held', !!isHeld(cell));
      button.setAttribute('aria-label', cell ? t(cell.type) + ' × ' + cell.count : 'Empty slot ' + (first() + i + 1));
    });
    detail();
  }

  function activate(slot) {
    const cell = cells[slot];
    if (!cell) return;
    selected = slot;
    if (isWeapon(cell.type)) {
      equipWeapon(isHeld(cell) ? null : cell.type);
      render();
    } else {
      const message = useSupply(cell.index);
      render();
      if (message) status.textContent = message;
    }
  }
  use.onclick = () => activate(selected);
  el('close-bag').onclick = resumeGame;

  function allowDrop(button, drop) {
    button.ondragover = event => {
      if (dragging === null) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      button.classList.add('drop-here');
    };
    button.ondragleave = () => button.classList.remove('drop-here');
    button.ondrop = event => {
      if (dragging === null) return;
      event.preventDefault();
      button.classList.remove('drop-here');
      drop(dragging);
    };
  }

  function move(slot, to) {
    bag.move(slot, to);
    page = Math.floor(to / pageSize);
    selected = to;
    render();
  }

  for (let i = 0; i < pageSize; i++) {
    const button = document.createElement('button');
    grid.append(button);
    const slot = () => first() + i;
    button.onclick = () => {
      selected = cells[slot()] ? slot() : null;
      detail();
    };
    button.ondblclick = () => activate(slot());
    button.oncontextmenu = event => {
      event.preventDefault();
      activate(slot());
    };
    tooltip(button, () => {
      const cell = cells[slot()];
      if (!cell) return;
      const hint = isWeapon(cell.type) ? 'Right-click to ' + action(cell).toLowerCase()
        : 'Right-click to use · 5 / 6 to bind';
      return [t(cell.type), t(items[cell.type].type), hint];
    });
    button.ondragstart = event => {
      dragging = slot();
      hideTip();
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', t(cells[dragging].type));
    };
    button.ondragend = () => {
      dragging = null;
      panel.querySelectorAll('.drop-here').forEach(node => node.classList.remove('drop-here'));
    };
    allowDrop(button, from => move(from, slot()));
  }

  function switchPage(index) {
    if (index < 0 || index * pageSize >= cells.length) return;
    page = index;
    render();
  }
  pages.forEach((button, index) => {
    const requirement = () => 'Requires a ' + (index === 1 ? 'small' : 'large') + ' backpack';
    tooltip(button, () => index * pageSize >= cells.length ? ['Page ' + (index + 1), requirement(), '']
      : ['Page ' + (index + 1), '45 slots', 'Drop items here to move them']);
    button.onclick = () => {
      if (index * pageSize >= cells.length) status.textContent = requirement();
      else switchPage(index);
    };
    allowDrop(button, from => {
      if (page === index) return;
      if (index * pageSize >= cells.length) {
        status.textContent = requirement();
        return;
      }
      const to = cells.findIndex((cell, i) => !cell && Math.floor(i / pageSize) === index);
      if (to < 0) status.textContent = 'Page full';
      else move(from, to);
    });
  });

  function equipSlot(slot) {
    const type = cells[slot]?.type;
    if (!isWeapon(type)) {
      status.textContent = 'Select a weapon first';
      return;
    }
    equipWeapon(type);
    render();
  }
  allowDrop(hand, equipSlot);
  hand.onclick = () => {
    if (state().equipped) {
      equipWeapon(null);
      render();
    } else equipSlot(selected);
  };
  tooltip(hand, () => state().equipped
    ? [t(state().equipped), t('held'), 'Click to unequip']
    : ['Weapon', t('unarmed'), 'Drag a weapon here to equip it']);
  tooltip(pack, () => [state().backpack ? t(state().backpack) : t('bagNone'),
    cells.length + ' slots', 'Better packs unlock more pages']);
  pack.onclick = () => { status.textContent = state().backpack ? t(state().backpack) : t('bagNone'); };

  function bind(key, slot) {
    const type = cells[slot]?.type;
    if (!type || isWeapon(type)) {
      status.textContent = 'Select a supply first';
      return;
    }
    bag.bind(key, type);
    render();
    status.textContent = t(type) + ' · Key ' + (5 + key);
  }
  quick.forEach((button, key) => {
    tooltip(button, () => {
      const type = bag.shortcuts[key];
      return type ? [t(type), 'Press ' + (5 + key) + ' in game to use', 'Right-click to clear']
        : ['Quick slot ' + (5 + key), 'Drag a supply here', 'Press ' + (5 + key) + ' in game to use'];
    });
    allowDrop(button, slot => bind(key, slot));
    button.onclick = () => bind(key, selected);
    button.oncontextmenu = event => {
      event.preventDefault();
      bag.bind(key, null);
      render();
    };
  });

  function handleKey(event) {
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
    const code = event.code;
    if (code in steps) {
      const index = Math.max(0, Math.min(pageSize - 1, Array.from(grid.children).indexOf(event.target) + steps[code]));
      grid.children[index].focus();
      selected = cells[first() + index] ? first() + index : null;
      detail();
    } else if (code === 'PageDown' || code === 'PageUp') {
      switchPage(page + (code === 'PageDown' ? 1 : -1));
    } else if (code === 'Digit5' || code === 'Digit6') {
      bind(code === 'Digit5' ? 0 : 1, selected);
    } else if (code === 'Enter' && grid.contains(event.target)) {
      if (!event.repeat) activate(first() + Array.from(grid.children).indexOf(event.target));
    } else if (code === 'Escape') {
      if (!event.repeat) resumeGame();
    } else return false;
    event.preventDefault();
    return true;
  }

  const handle = el('bag-handle');
  let offset;
  handle.onpointerdown = event => {
    if (event.button !== 0 || event.target.closest('button')) return;
    const rect = panel.getBoundingClientRect();
    offset = [event.clientX - rect.x, event.clientY - rect.y];
    handle.setPointerCapture(event.pointerId);
  };
  handle.onpointermove = event => {
    if (!handle.hasPointerCapture(event.pointerId)) return;
    panel.style.left = Math.max(0, Math.min(innerWidth - panel.offsetWidth, event.clientX - offset[0])) + 'px';
    panel.style.top = Math.max(0, Math.min(innerHeight - panel.offsetHeight, event.clientY - offset[1])) + 'px';
  };
  window.addEventListener('resize', () => {
    panel.style.left = panel.style.top = '';
    hideTip();
  });

  return {
    handleKey, hideTip, refreshShortcuts,
    open() {
      dragging = selected = null;
      render();
      el('close-bag').focus({ preventScroll: true });
    },
    reset() {
      page = 0;
      selected = null;
    },
  };
}
