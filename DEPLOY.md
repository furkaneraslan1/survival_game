# Deployment

The game runs at [lastwatch.fgsk.space](https://lastwatch.fgsk.space/). Local development does not change: `npm run dev` and `npm run db:local` work as before, and nothing below is needed to work on the game.

## What goes live

The `live` branch is the site. Work on `main` as usual; nothing on `main` goes live by itself. To publish:

```bash
git push origin main:live
```

About a minute later the server notices the new commit, builds the Docker image (which runs `npm run test:unit` and `npm run build`) and replaces the running game. If the build or a test fails, the old version keeps running and the new commit is not deployed. The previous version is kept, so it can be restored quickly.

Pushes to `live` should be fast-forwards from `main`. Do not force-push `live`.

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
