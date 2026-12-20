# Notes for coding agents

- Read `DEPLOY.md` before changing `server.mjs`, `Dockerfile`, `.dockerignore`, `accounts-server.mjs`, `world-store.mjs` or anything that changes world generation.
- Work on `main`. The `live` branch is the public site: pushing to it deploys within about a minute. Never push or force-push `live` unless the user asks for a release.
- Players' saved worlds depend on the generator and the save format. Flag any change that could move, break or reset an existing world, and ask before releasing it.
- Keep `npm run dev` and `npm run db:local` working without Docker; production files must not be needed locally.
