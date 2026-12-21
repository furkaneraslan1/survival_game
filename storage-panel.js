import { items, itemImage } from './item-catalog.js';
import { t } from './language.js';

export const chestCapacity = 12;
export function storagePanel(activeChest, bag, equipped, transferItem, message = '') {
  const chest = activeChest.contents.map((type, index) => ({ type, index, count: 1 }));
  const pack = bag.cells().filter(Boolean);
  for (const [id, list, limit] of [
    ['chest', chest, chestCapacity],
    ['pack', pack, bag.cells().length],
  ]) {
    const container = document.getElementById(id + '-items');
    document.getElementById(id + '-count').textContent = list.length + ' / ' + limit;
    container.replaceChildren();
    if (!list.length) container.textContent = t('empty');
    list.forEach(({ type, index, count }) => {
      const button = document.createElement('button');
      button.type = 'button';
      const label = document.createElement('strong');
      const action = document.createElement('small');
      const held = id === 'pack' && type === equipped && index === bag.items.indexOf(type);
      label.textContent = t(type) + (count > 1 ? ' × ' + count : '') + (held ? ' · ' + t('held') : '');
      action.textContent =
        id === 'pack' ? t('storeItem') : items[type].capacity ? t('wearItem') : t('takeItem');
      if (count > 1) action.textContent += ' 1';
      button.append(itemImage(type), label, action);
      button.addEventListener('click', () => transferItem(id === 'chest', index));
      container.append(button);
    });
  }
  document.getElementById('chest-message').textContent = message || t('storageHelp');
}
