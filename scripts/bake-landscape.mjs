import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

// Bake once to keep procedural canvas work off the gameplay thread.
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  browser = await chromium.launch(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } :
    { channel: process.platform === 'win32' ? 'msedge' : 'chrome' });
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0] + 'terrain-designs.js');
  const images = await page.evaluate(async () => {
    const { crown, ripples, surfaceDesign, treeBark } = await import('/terrain-designs.js');
    const result = {};
    for (let i = 0; i < 3; i++) {
      for (const [prefix, texture] of Object.entries({
        WA: ripples(i), FR: crown(i, 0), bark: treeBark(i),
        SO: surfaceDesign(i).map, RD: surfaceDesign(i, true).map,
      })) {
        const ext = prefix === 'WA' ? 'png' : 'webp';
        result[prefix + '0' + (i + 1) + '.' + ext] = texture.image.toDataURL('image/' + ext, .9).split(',')[1];
      }
    }
    return result;
  });
  await mkdir('assets/regions', { recursive: true });
  for (const [file, data] of Object.entries(images)) {
    await writeFile('assets/regions/' + file, Buffer.from(data, 'base64'));
  }
  console.log('Baked', Object.keys(images).length, 'landscape textures');
} finally {
  await browser?.close();
  await server.close();
}
