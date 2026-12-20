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
  document.title = 'Forest shelters';
  const sites = ['North', 'West', 'South'];
  const choices = [
    [
      ['hut1', 'Porch cabin', 'Dark timber and wagon'],
      ['hut2', 'Tiled cottage', 'Wide room and green siding'],
      ['hut3', 'Hunting hut', 'Boarded window and bed'],
    ],
    [
      ['basement0', 'No basement', 'Continuous timber floor'],
      ['basement1', 'Infirmary', 'Hospital bed and medkit'],
      ['basement2', 'Storeroom', 'Wooden crates and small pack'],
    ],
  ];
  root.innerHTML = `
    <header><a href="./">← Back to game</a>
      <a href="./secim.html">Model library</a>
      </header>
    <h1>${document.title}</h1>
    <p>Choose a house and basement for each location. Saved layouts apply to new games in this browser.</p>
    <nav>${sites.map((name, i) => `<button data-site="${i}" aria-pressed="${site === i}">
      0${i + 1} · ${name}<small>${choices[0][plans[i][0]][1]} · ${choices[1][plans[i][1]][1]}</small></button>`).join('')}</nav>
    ${choices.map((group, floor) => `<section><h2>${floor ? 'Basement' : 'House'}</h2>
      <div>${group.map(([file, name, description], i) => `<button data-floor="${floor}" data-option="${i}" aria-pressed="${plans[site][floor] === i}">
        <img src="./catalog/${file}.webp" alt=""><strong>${name}</strong><small>${description}</small></button>`).join('')}</div></section>`).join('')}
    <footer><button id="reset">Reset to defaults</button>
      <span role="status"></span><button id="save">Save all</button>
      <button id="visit">Save and visit →</button></footer>`;
  root.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    const { floor, option } = button.dataset;
    if (button.id === 'save' || button.id === 'visit') {
      const status = root.querySelector('[role=status]');
      try {
        saveShelters(plans);
        status.textContent = 'Saved';
        if (button.id === 'visit') location.href = './?shelter=' + (site + 1);
      } catch {
        status.textContent = 'Storage unavailable.';
      }
      return;
    }
    if (button.id === 'reset') plans = defaults.map(row => row.slice());
    if (button.dataset.site !== undefined) site = Number(button.dataset.site);
    if (floor !== undefined) plans[site][floor] = Number(option);
    const index = [...root.querySelectorAll('button')].indexOf(button);
    render();
    root.querySelectorAll('button')[index].focus({ preventScroll: true });
  };
}
render();
