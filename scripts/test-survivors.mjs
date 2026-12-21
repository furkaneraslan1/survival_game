// Run after npm run build. This exercises the shipped assets with an in-memory
// session fixture. The separate account round trip covers PostgreSQL.
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const server = await preview({ configFile: false, preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.CAST_BROWSER || (process.platform === 'win32' ? 'msedge' : 'chrome'),
  });
  const page = await browser.newPage({ viewport: { width: 1080, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || /PropertyBinding/.test(m.text())) errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  let session = null;
  await page.route('**/api/world/*', async (r) => {
    if (r.request().url().endsWith('/session')) return r.fulfill({ json: session });
    const { state } = r.request().postDataJSON();
    session.state = { ...session.state, ...state };
    await r.fulfill({ json: { revision: ++session.revision } });
  });
  const url = server.resolvedUrls.local[0];
  const open = async () => {
    await page.goto(url);
    await page.click('#choose');
    await page.waitForSelector('#spawn:enabled');
  };
  const enter = async () => {
    await page.click('#spawn');
    await page.waitForFunction(() => !!document.pointerLockElement);
    await page.keyboard.down('c');
    await page.keyboard.down('w');
    await page.waitForTimeout(260);
    await page.keyboard.up('c');
    await page.keyboard.up('w');
    await page.evaluate(() => document.exitPointerLock());
    await page.waitForSelector('#start:visible');
  };
  await open();
  const ids = await page.locator('#portraits button').evaluateAll((bs) => bs.map((b) => b.dataset.id));
  assert.equal(new Set(ids).size, 10);
  assert.equal(await page.locator('#demo option').count(), 16);
  await page.click('#back-home');
  await page.click('#choose');
  for (const [index, id] of ids.entries()) {
    if (index) {
      await open();
      assert.equal(await page.getAttribute('#portraits [aria-pressed=true]', 'data-id'), ids[index - 1]);
    }
    await page.click('[data-id=' + id + ']');
    await page.fill('#nickname', 'Scout ' + index);
    await page.click('#colors [title=Rust]');
    await page.selectOption('#demo', 'Sprint');
    await page.click('#turn');
    await enter();
    assert.equal(await page.textContent('#survivor-tag'), 'Scout ' + index);
    console.log('Spawned', id);
  }
  session = { name: 'tester', seed: '827', state: { player: { wood: 72 }, vehicles: [[1,2,3]] }, revision: 0 };
  await open();
  await page.click('[data-id=emma]');
  await page.fill('#nickname', 'Field test');
  await page.click('#colors [title=Forest]');
  await enter();
  await page.waitForFunction(() => document.querySelector('#profile-status').textContent.startsWith('Saved'));
  assert.deepEqual(session.state.story.player.survivor, { id: 'emma', name: 'Field test', finish: 'Forest' });
  session.state.story.player.backpack = 'largePack';
  session.state.story.player.inventory = ['axe', 'water', 'water'];
  session.state.story.player.bagLayout = { positions: [4, 112, 112], shortcuts: ['water', null] };
  session.state.story.player.equipped = 'axe';
  session.state.story.player.wood = 47;
  await open();
  assert.equal(await page.inputValue('#nickname'), 'Field test');
  assert.equal(await page.getAttribute('#portraits [aria-pressed=true]', 'data-id'), 'emma');
  assert.equal(await page.getAttribute('#colors [aria-pressed=true]', 'title'), 'Forest');
  await page.click('[data-id=ryan]');
  await enter();
  await page.waitForFunction(() => document.querySelector('#profile-status').textContent.startsWith('Saved'));
  assert.equal(session.state.story.player.survivor.id, 'ryan');
  assert.equal(session.state.story.player.backpack, 'largePack');
  assert.equal(session.state.story.player.equipped, 'axe');
  assert.equal(session.state.story.player.wood, 47);
  assert.deepEqual(session.state.story.player.bagLayout, { positions: [4, 112, 112], shortcuts: ['water', null] });
  delete session.state.story.player.bagLayout;
  delete session.state.story.player.survivor;
  await open();
  assert.equal(await page.getAttribute('#portraits [aria-pressed=true]', 'data-id'), 'andre');
  await enter();
  await page.waitForFunction(() => document.querySelector('#profile-status').textContent.startsWith('Saved'));
  assert.deepEqual(session.state.story.player.bagLayout, { positions: [0, 1, 1], shortcuts: [null, null] });
  assert.deepEqual(session.state.player, { wood: 72 });
  assert.deepEqual(session.state.vehicles, [[1,2,3]]);
  assert.deepEqual(errors, []);
  console.log('All ten spawns, guest preferences, profile restore and legacy save passed');
} finally {
  await browser?.close();
  await server.close();
}
