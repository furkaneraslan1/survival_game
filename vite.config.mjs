import { accountService } from './accounts-server.mjs';

function install(server) {
  const service = accountService();
  server.middlewares.use('/api/world', service.handle);
  server.httpServer.once('close', service.close);
}

export default {
  plugins: [{ name: 'last-watch-worlds', configureServer: install, configurePreviewServer: install }],
};
