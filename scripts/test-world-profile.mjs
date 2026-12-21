import { legacyFixture } from './legacy-fixture.mjs';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import pg from 'pg';
import { accountService } from '../accounts-server.mjs';
import { databaseUrl } from '../world-store.mjs';

if (!databaseUrl) {
  console.log('Skipped account round trip. Configure PostgreSQL to run it.');
  process.exit(0);
}
const schema = 'test_world_' + randomBytes(8).toString('hex');
const service = accountService(databaseUrl, schema);
const server = await createServer({ configFile:false, cacheDir:'node_modules/.vite-account-test', server:{ host:'127.0.0.1', port:0 }, logLevel:'error',
  plugins:[legacyFixture(),{name:'test-world', configureServer(s) { s.middlewares.use('/api/world', service.handle); }}] });
const errors = [];
let browser;
try {
  await server.listen();
  browser = await chromium.launch(process.env.BROWSER_PATH ? { executablePath:process.env.BROWSER_PATH } :
    {channel:process.platform === 'win32' ? 'msedge' : 'chrome'});
  async function visit() {
    const page = await browser.newPage({viewport:{width:1200,height:760}});
    page.setDefaultTimeout(45000);
    page.on('pageerror', err => { errors.push(err.message); console.log(err.message); });
    await page.route('**/main.js*', async route => {
      const response = await route.fetch();
      await route.fulfill({response, body:await response.text() + `
        window.current = () => [worldSeed, city.x, city.z, shelters[3].x, snapshot()];
        window.collect = () => {
          population.length && (population[0].dead = true);
          updateWood(55);
          receiveItem('largePack');
          receiveItem('axe');
          lootItems[1].taken = true;
          chests[0].contents = ['knife'];
          forest.trees[0].hits = 2;
          forest.cutTree(forest.trees[0]);
          const hut = shelters[3];
          player.position.set(hut.x + hut.half + 4.5, 0, hut.z + hut.rear + 1.9);
          yaw = Math.PI / 2;
          pitch = .05;
          setBuildMode('annex');
          if (!tryBuild()) throw Error('Extension placement failed');
          setBuildMode(null);
          setDoor(hut.entry,true);
          boardDoor(shelters[2].entry,4);
          player.position.set(hut.x,0,hut.z+6.4);
          yaw = 0;
          pitch = .28;
          setBuildMode('camp');
          buildRotation = 1;
          if (!tryBuild()) throw Error('Bed placement failed');
          setBuildMode(null);
          const mid = (hut.rear + 8)/2;
          player.position.set(hut.x,0,hut.z+mid-1);
          pitch = .45;
          setBuildMode('storage');
          if (!tryBuild()) throw Error('Chest placement failed');
          [...structures.values()].at(-1).chest.contents.push('bandage');
          setBuildMode(null);
          document.exitPointerLock();
          showPause();
        };
      `});
    });
    page.on('response', response => {
      if (response.url().includes('/api/world/')) console.log(response.status(), response.url().split('/').at(-1));
    });
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForFunction(() => window.current);
    return page;
  }
  const password = randomBytes(16).toString('hex');
  async function signIn(page, action) {
    await page.click('#profile-login');
    await page.fill('input[name=username]', 'Tester');
    await page.fill('input[name=password]', password);
    await page.click('button[value=' + action + ']');
    await page.waitForFunction(() => window.current && document.querySelector('#profile-name').textContent === 'tester');
  }
  const first = await visit();
  await signIn(first, 'register');
  console.log('Starting world');
  await first.click('#choose');
  await first.click('[data-id=carlos]');
  await first.fill('#nickname', 'Pine');
  await first.click('#colors [title=Ash]');
  await first.click('#spawn');
  await first.waitForFunction(() => !!document.pointerLockElement);
  await first.evaluate(() => window.collect());
  console.log('Saving profile');
  await first.click('#profile-save');
  await first.waitForFunction(() => document.querySelector('#profile-status').textContent.startsWith('Saved'));
  const expected = await first.evaluate(() => window.current());
  assert.deepEqual(expected[4].player.survivor, {id:'carlos',name:'Pine',finish:'Ash'});
  assert.equal(expected[4].player.wood, 37);
  assert.equal(expected[4].construction.length, 3);
  if (process.env.PROFILE_SHOT) await first.screenshot({path:process.env.PROFILE_SHOT});
  await first.click('#profile-logout');
  await first.waitForSelector('#profile-login');
  console.log('Signed out');
  await first.close();
  const second = await visit();
  await signIn(second, 'login');
  const actual = await second.evaluate(() => window.current());
  assert.deepEqual(actual, expected);
  assert.deepEqual(errors, []);
  console.log('Restored the same terrain, avatar, inventory, wood, extension, bed, storage, doors, trees and loot in a fresh browser context.');
} finally {
  await browser?.close();
  await server.close();
  await service.close();
  const client = new pg.Client({connectionString:databaseUrl});
  await client.connect();
  await client.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
  await client.end();
}
