import './shelter-picker.css';
import { defaults, readShelters, saveShelters } from './shelter-settings.js';
import { applyLanguage } from './language.js';

applyLanguage();
let site = 0;
let plans = readShelters();
const root = document.createElement('main');
document.body.className = 'picker';
document.body.replaceChildren(root);

function render() {
  const english = document.documentElement.lang === 'en';
  const tr = (a, b) => english ? b : a;
  document.title = tr('Orman barınakları', 'Forest shelters');
  const sites = [tr('Kuzey', 'North'), tr('Batı', 'West'), tr('Güney', 'South')];
  const choices = [
    [
      ['hut1', tr('Verandalı kulübe', 'Porch cabin'), tr('Koyu ahşap ve at arabası', 'Dark timber and wagon')],
      ['hut2', tr('Kiremit çatılı ev', 'Tiled cottage'), tr('Geniş salon ve yeşil cephe', 'Wide room and green siding')],
      ['hut3', tr('Avcı barakası', 'Hunting hut'), tr('Tahtalı pencere ve yatak', 'Boarded window and bed')],
    ],
    [
      ['basement0', tr('Alt kat yok', 'No basement'), tr('Kesintisiz ahşap zemin', 'Continuous timber floor')],
      ['basement1', tr('Revir', 'Infirmary'), tr('Hasta yatağı ve ilk yardım seti', 'Hospital bed and medkit')],
      ['basement2', tr('Erzak deposu', 'Storeroom'), tr('Ahşap kasalar ve küçük çanta', 'Wooden crates and small pack')],
    ],
  ];
  root.innerHTML = `
    <header><a href="./">← ${tr('Oyuna dön', 'Back to game')}</a>
      <a href="./secim.html">${tr('Model arşivi', 'Model library')}</a>
      <button id="lang">${english ? 'TR' : 'EN'}</button></header>
    <h1>${document.title}</h1>
    <p>${tr('Her noktaya bir ev ve alt kat seç. Kaydettiğin düzen bu tarayıcıda yeni oyuna uygulanır.', 'Choose a house and basement for each location. Saved layouts apply to new games in this browser.')}</p>
    <nav>${sites.map((name, i) => `<button data-site="${i}" aria-pressed="${site === i}">
      0${i + 1} · ${name}<small>${choices[0][plans[i][0]][1]} · ${choices[1][plans[i][1]][1]}</small></button>`).join('')}</nav>
    ${choices.map((group, floor) => `<section><h2>${floor ? tr('Alt kat', 'Basement') : tr('Ev', 'House')}</h2>
      <div>${group.map(([file, name, description], i) => `<button data-floor="${floor}" data-option="${i}" aria-pressed="${plans[site][floor] === i}">
        <img src="./catalog/${file}.webp" alt=""><strong>${name}</strong><small>${description}</small></button>`).join('')}</div></section>`).join('')}
    <footer><button id="reset">${tr('Varsayılana dön', 'Reset to defaults')}</button>
      <span role="status"></span><button id="save">${tr('Tümünü kaydet', 'Save all')}</button>
      <button id="visit">${tr('Kaydet ve git', 'Save and visit')} →</button></footer>`;
  root.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    const { floor, option } = button.dataset;
    if (button.id === 'save' || button.id === 'visit') {
      const status = root.querySelector('[role=status]');
      try {
        saveShelters(plans);
        status.textContent = tr('Kaydedildi', 'Saved');
        if (button.id === 'visit') location.href = './?shelter=' + (site + 1);
      } catch {
        status.textContent = tr('Tarayıcı kayda izin vermedi.', 'Storage unavailable.');
      }
      return;
    }
    if (button.id === 'reset') plans = defaults.map(row => row.slice());
    if (button.id === 'lang') applyLanguage(english ? 'tr' : 'en');
    if (button.dataset.site !== undefined) site = Number(button.dataset.site);
    if (floor !== undefined) plans[site][floor] = Number(option);
    const index = [...root.querySelectorAll('button')].indexOf(button);
    render();
    root.querySelectorAll('button')[index].focus({ preventScroll: true });
  };
}
render();
