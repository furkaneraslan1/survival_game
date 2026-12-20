# Deployment

The game runs at [lastwatch.fgsk.space](https://lastwatch.fgsk.space/). Local development does not change: `npm run dev` and `npm run db:local` work as before, and nothing below is needed to work on the game.

## What goes live

Keep development on `main`. Never push to `live` without explicit approval for that release. Do not push the development tree to `live`. A push triggers automatic deployment. Do not rewrite the branch history.

Run `npm test` and then `npm run release:prepare` from a clean, reviewed checkout. The latter runs unit tests, builds the client and prepares a new ignored `release/game-*` directory. It never publishes. Check the package in isolation before requesting approval. The client contains compiled JavaScript and the assets needed by the browser. These are publicly downloadable. Keep credentials and private logic on the server.

For an approved release, use an isolated checkout based on the current remote `live` tip. Replace its tracked tree with only the verified package contents, including deletions. Review the complete tree before creating a fast-forward release commit. Keep `dist/` tracked in that release tree. Its Dockerfile installs runtime dependencies and serves the prebuilt client without a build stage. Older Git history remains accessible to repository readers.

For local protection install `scripts/protect-live.sh` as the executable Git pre-push hook in development clones without an existing hook. If a hook already exists, integrate the check instead of overwriting it. The hook is local and does not enforce GitHub permissions.

## Before pushing to live

- Saved worlds belong to real players. The account seed decides the world layout and the README notes that replays assume the same generator version. A change to generation (terrain, villages, loot, infected placement) can move or break existing players' worlds. Release such changes on purpose, and say so in the commit message.
- Keep the save format readable by the next version: `/api/world` (`accounts-server.mjs`, `world-store.mjs`) and the stored `state` keys. The schema is created by `migrate()` on first use; add columns or tables there in a way that works on an existing database.
- Run `npm test` locally first.

## Production files

These files are only for the server. Change them with care: a broken one stops the next deploy.

| File | Purpose |
|---|---|
| `server.mjs` | Serves `dist/` and `/api/world` behind the HTTPS proxy. Imports `accountService` from `accounts-server.mjs`. |
| `Dockerfile` | Builds and tests the game, then makes the runtime image. |
| `.dockerignore` | Keeps `node_modules`, `dist`, `.git` and Unity caches out of the build. |

`server.mjs` needs `accountService()` to keep returning `{ handle, close }`, `handle(req, res)` to serve `/api/world/*`, and `accounts-server.mjs` and `world-store.mjs` to import only from npm `dependencies` and each other. If you move or rename these, update `server.mjs` and the `COPY` line in the `Dockerfile` in the same commit.

The server side (Docker Compose, database, backups, the deploy job) lives in the server owner's own repository, not here.
