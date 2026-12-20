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

## How the server side works

The server side (Docker Compose, the database, backups, the deploy job) lives in the server owner's private repository. In short:

- A job on the server checks the `live` branch on GitHub once a minute. On a new commit it builds the image from this repo's `Dockerfile`, starts it and waits for `/healthz` to answer.
- If the build fails, a unit test fails or the new version does not become healthy within about 90 seconds, the previous version keeps (or goes back to) serving the site. That commit is not tried again; push a fixed commit to `live`. Note: a version that builds but crashes on start takes the site down for about two minutes until the automatic rollback.
- The game runs in its own container next to its own PostgreSQL 17. It cannot reach the server's other services, and the database cannot reach the internet. The game container's file system is read-only.
- HTTPS ends at a reverse proxy (Caddy) in front of the game. That is why `server.mjs` reads `X-Forwarded-Proto` and `X-Forwarded-For` for the account service's origin check, secure cookie and sign-in rate limit.
- The database is backed up every night.
- Ask the server owner for deploy logs or a rollback.

## Why it is set up this way (decisions, 2026-12-21)

- **A `live` branch instead of deploying `main`:** `main` gets frequent work-in-progress commits. Players' saved worlds depend on the generator version, so releases should be deliberate. `live` lets the developer choose when.
- **The server polls GitHub instead of a webhook or GitHub Actions:** polling needs no secrets or settings in this repo. Actions would need a key to the server stored here, so anyone who could change this repo's workflows would get into the server. A webhook would deploy instantly but needs a public endpoint on the server and admin rights here; it can be added later, with polling kept as a backup.
- **Production files live in this repo:** so the developer and coding agents see them, keep them working, and know about the release flow. They are new files only; local development does not use them.
- **Images are built on the server:** no registry and no stored credentials are needed. The build runs the unit tests (`npm run test:unit`); the browser suite (`npm test`) needs Chrome and is left to local runs.

## Verified on 2026-12-21

Register, save, sign out, sign in and reload over HTTPS; a wrong password is refused; a request from another origin is refused. On a temporary branch: a good commit deployed, a commit with a broken build was refused while the old version kept serving, and a commit that crashed on start was rolled back automatically.
