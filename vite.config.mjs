import { readFileSync } from 'node:fs';
import { accountService } from './accounts-server.mjs';

function install(server) {
  const service = accountService();
  server.middlewares.use('/api/world', service.handle);
  server.httpServer.once('close', service.close);
}

// Only runtime resources referenced by URL strings need manual copying.
const publicFiles = [
  'catalog/buildings/RW01.glb',
  ...['RD09','RD11','RD12','KN01','KN13','AX01','AX03','AX05'].map(code => 'catalog/world/' + code + '.webp'),
];

export default {
  build: {
    copyPublicDir: false, sourcemap: false,
    // Both playable maps share the existing release allowlist for game chunks.
    rollupOptions: { output: { chunkFileNames: 'assets/main-[hash].js' } },
  },
  plugins: [{
    name: 'game-resources',
    apply: 'build',
    generateBundle() {
      for (const fileName of publicFiles) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync('public/' + fileName) });
      }
    },
  }, { name: 'last-watch-worlds', configureServer: install, configurePreviewServer: install }],
};
