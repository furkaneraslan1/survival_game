// Package only the built client and runtime server. This script never calls Git.
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const read = file => readFileSync(file, 'utf8');
const files = readdirSync('dist', { recursive: true, withFileTypes: true });
const paths = [];
for (const entry of files) {
  if (entry.isDirectory()) continue;
  const file = join(entry.parentPath, entry.name).replaceAll('\\', '/');
  const allowed = /^dist\/(index\.html|catalog\/buildings\/RW01\.glb|catalog\/world\/(RD09|RD11|RD12|KN01|KN13|AX01|AX03|AX05)\.webp|assets\/((index|main|profile)-[\w-]+\.(js|css)|selected-motions-[\w-]+\.json|[^/]+-[\w-]{8}\.(glb|webp|png|jpg|svg)))$/;
  if (!entry.isFile() || !allowed.test(file)) throw Error('Unexpected release file: ' + file);
  if (/\.(js|html|css)$/.test(file) &&
      /sourceMappingURL|localMotions|DATABASE_URL|\/assets\/local\/|unity-export|station-picker|survivor-guide/.test(read(file)))
    throw Error('Development content in ' + file);
  paths.push(file);
}
if (!paths.includes('dist/index.html') || !paths.some(f => f.startsWith('dist/assets/main-')))
  throw Error('Missing game build');

const { name, version, dependencies } = JSON.parse(read('package.json'));
const pkg = { name, version, private: true, dependencies };
const lock = JSON.parse(read('package-lock.json'));
lock.packages[''] = { name, version, dependencies };
for (const [key, value] of Object.entries(lock.packages)) if (value.dev) delete lock.packages[key];

const docker = read('Dockerfile');
const runtime = docker.slice(docker.lastIndexOf('FROM ')).replace('COPY --from=build /app/dist ./dist', 'COPY dist ./dist');
if (!runtime.includes('COPY dist ./dist') || runtime.includes('COPY . .')) throw Error('Review runtime Dockerfile');
mkdirSync('release', { recursive: true });
const output = mkdtempSync('release/game-');
for (const path of [...paths, 'server.mjs', 'accounts-server.mjs', 'world-store.mjs']) {
  const target = join(output, path);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(path, target);
}
writeFileSync(join(output, 'Dockerfile'), runtime);
for (const [file, data] of [['package.json', pkg], ['package-lock.json', lock]])
  writeFileSync(join(output, file), JSON.stringify(data, null, 2) + '\n');
console.log('Prepared', output, 'with', paths.length, 'client files. No push performed.');
