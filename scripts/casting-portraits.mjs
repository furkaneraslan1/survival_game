// Render the picker images from the actual models using a private Vite instance.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { writeFile, readdir } from 'node:fs/promises';

const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 0 },
  cacheDir: 'node_modules/.vite-portraits',
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : 'chrome' });
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0] + 'assets/casting/README.md');
  for (const name of (await readdir('assets/casting')).filter((f) => f.endsWith('.glb'))) {
    const data = await page.evaluate(async (file) => {
      const T = await import('/node_modules/three/build/three.module.js');
      const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
      const { scene, animations } = await new GLTFLoader().loadAsync('/assets/casting/' + file);
      const mixer = new T.AnimationMixer(scene);
      mixer.clipAction(animations.find((a) => a.name === 'Idle')).play();
      mixer.update(0.4);
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(300, 300);
      renderer.toneMapping = T.ACESFilmicToneMapping;
      const camera = new T.PerspectiveCamera(26, 1, 0.02, 10);
      scene.add(new T.HemisphereLight(0xfffaff, 0x92867c, 1.3));
      for (const [color, x, y, z, intensity] of [
        [0xffe6c6, 3, 4, 4, 3],
        [0xd0e6ff, -2, 2, -2, 4],
      ]) {
        const light = new T.DirectionalLight(color, intensity);
        light.position.set(x, y, z);
        scene.add(light);
      }
      const center = scene.getObjectByName('Head').getWorldPosition(new T.Vector3());
      center.y -= 0.036;
      camera.position.copy(center).add(new T.Vector3(-0.25, 0.04, 1.06));
      camera.lookAt(center);
      renderer.render(scene, camera);
      const result = renderer.domElement.toDataURL('image/webp', 0.94);
      renderer.dispose();
      renderer.forceContextLoss();
      return result.split(',')[1];
    }, name);
    await writeFile('assets/casting/' + name.replace('.glb', '.webp'), Buffer.from(data, 'base64'));
  }
} finally {
  await browser?.close();
  await server.close();
}
