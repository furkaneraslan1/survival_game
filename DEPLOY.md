# Deployment

The game runs at [lastwatch.fgsk.space](https://lastwatch.fgsk.space/). This file explains how a change reaches the site, what was set up on 2026-12-21 and why. Local development does not change: `npm run dev` and `npm run db:local` work as before, and nothing here is needed to work on the game.

## Releasing

Work on `main` as usual. Nothing on `main` goes live by itself. When a version should go live:

```bash
git push origin main:live
```

About a minute later the site runs that commit. Push `live` as a fast-forward from `main`; do not force-push it.

## What happens after a push to `live`

1. A job on the server checks the `live` branch on GitHub once a minute and sees the new commit.
2. It builds a Docker image from this repo's `Dockerfile`. The build runs `npm run test:unit` and `npm run build`.
3. It starts the new image as a trial, next to the running site and out of visitors' reach, and checks that `/healthz` and `/api/world/session` answer.
4. Only then does it replace the running container. The reverse proxy holds requests during the swap, so visitors see no error.

If the build fails, a unit test fails or the trial does not answer within about a minute, nothing changes: the site keeps running the previous version, with no downtime. The server does not retry that commit; push a fixed commit to `live`. The previous version is kept on the server, so the server owner can roll back with one command.

## Before pushing to `live`

- **Saved worlds belong to real players.** The account seed decides the world layout, and replays assume the same generator version (see the README). A change to generation (terrain, villages, loot, infected placement) can move or break an existing player's world. Release such changes on purpose and say so in the commit message.
- **Keep old saves readable.** The save API (`accounts-server.mjs`, `world-store.mjs`) and the stored `state` keys must accept what the previous version wrote. `migrate()` creates the schema on first use; add tables or columns there in a way that works on an existing database.
- **Run `npm test` locally first.** The server runs only the unit tests; the browser suite needs Chrome.

## Production files in this repo

These files are used only on the server. A broken one stops the next deploy (the site keeps running the old version).

| File | Purpose |
|---|---|
| `server.mjs` | Serves the built game (`dist/`) and `/api/world` behind the HTTPS proxy, plus `/healthz`. |
| `Dockerfile` | Builds and tests the game, then makes the runtime image (Node 24, runs as a non-root user). |
| `.dockerignore` | Keeps `node_modules`, `dist`, `.git` and Unity caches out of the build. `unity/Assets` stays in: the game imports models from it. |
| `AGENTS.md`, `CLAUDE.md` | Short rules for coding agents: work on `main`, never push `live` unasked, flag changes that could break saved worlds. |

`server.mjs` relies on `accountService()` returning `{ handle, close }`, on `handle(req, res)` serving `/api/world/*`, and on `accounts-server.mjs` and `world-store.mjs` importing only npm `dependencies` and each other. If you move or rename them, update `server.mjs` and the `COPY` line in the `Dockerfile` in the same commit.

## What was set up, and why

**The server side** (Docker Compose, database, backups, the deploy job) lives in the server owner's private repository. The game runs in its own container next to its own PostgreSQL 17 database:

- The game container's file system is read-only. It has no special permissions, a memory limit, and no access to the server's other services.
- The database is reachable only from the game and has no internet access.
- The database is backed up every night, and uptime monitoring checks `/healthz`.

**Why `server.mjs` was needed.** The save API ran only inside Vite's development server. Vite advises against using it in production, so `server.mjs` serves the built files and the same API with plain Node. It also handles one detail of running behind a proxy: HTTPS ends at the proxy, so the account service would see plain HTTP from the proxy's address. It would then refuse every sign-in, because the origin check expects `https://`. It would also skip the secure cookie and count all visitors as one address in the sign-in rate limit. For API requests, `server.mjs` reads the proxy's `X-Forwarded-Proto` and `X-Forwarded-For` headers. It closes those connections after the reply, so the values never carry over to another request. The account code itself is unchanged.

**Why a `live` branch.** `main` gets frequent work-in-progress commits, and players' saved worlds depend on the generator version. With `live`, the developer decides when a version goes out.

**Why the server polls GitHub.** Polling needs no settings, keys or secrets in this repo. A missed check is caught by the next one. GitHub Actions would need a key to the server stored in this repo, so anyone able to change its workflows would get into the server. A webhook would deploy instantly but needs admin rights on this repo and a public endpoint on the server. One can still be added later, with polling kept as a backup.

**Why the trial run.** Without it, a version that builds but crashes on start would replace the running site. The site would then be down until a rollback. The trial catches that before visitors are affected.

**Why the files live in this repo.** So the developer and coding agents see the release flow and keep the production files working. They are new files only; nothing that existed before was changed.

## What was tested (2026-12-21)

- **Accounts over HTTPS on the live site:** register, save, sign out, sign in and reload; the world came back. A wrong password was refused, and so was a request from another origin.
- **The deploy job, on a temporary branch (since deleted):**
  - A good commit went live. During the swap, 0 of 71 health probes (one every half second) failed.
  - A commit with a broken build was refused, and the site kept serving.
  - A commit that crashed on start failed the trial and never reached visitors (0 of 42 probes failed).
- **Isolation:** from the game container, the server's other services cannot be reached.
- **Backup:** the nightly database backup was run once and checked.

## Questions

Ask the server owner for deploy logs, a rollback or a forced rebuild of the current `live` commit.
