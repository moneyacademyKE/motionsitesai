# MotionSites AI

A SolidJS gallery of local AI prompts and motion previews. Markdown in `prompts/` and media in `assets/` are the source of truth. The build generates `public/catalog.json` and packages the gallery and its media in `dist/` for the Cloudflare Worker. The gallery also links to selected free MotionSites designs; those links aren't counted as local prompts.

## Develop locally

Use Bun 1.4.5 and Node.js 22.19 or newer (required by Wrangler). Install with the Bun lockfile:

```sh
bun install --frozen-lockfile
bun run dev
```

Open `http://localhost:3000`. Vite generates the catalog at startup. If you edit Markdown while Vite is running, use `bun run build:catalog` and reload. To try the compiled gallery locally, run `bun run build` and then `bun run start` instead.

## Verify a change

```sh
bun run typecheck
bun run test
bun run playwright install --only-shell chromium
bun run test:e2e
```

The default project test script runs local unit and integration tests. The browser suite builds and tests the local gallery on an ephemeral port. `bun run test:live` and `bun run diff-live` are separate, opt-in checks against the deployed Worker.

## Refresh the catalog

```sh
bun run update
```

This rebuilds from local `prompts/` and `assets/` only. It **does not scrape, download, or deploy**. `bun run diff-live` compares with our deployed Worker, not the upstream MotionSites catalog.

For current free designs, use the gallery's MotionSites links, then **Copy Prompt** on the design page. A free listing permits using the prompt as described in the [MotionSites Terms of Use](https://motionsites.ai/terms), not scraping or mirroring the library. To backfill local copies, obtain an authorized export and permission to redistribute the prompt text and any media you plan to publish. Add approved Markdown and assets locally, review the changes, and run `bun run update`.

## Deploy

For an interactive deploy, sign in with `bun run wrangler login`. To use a token instead, create a **new** scoped Cloudflare Workers deploy token for the account that owns `motionsitesai-prompts`. On first setup, copy the blank template without overwriting an existing file:

```sh
(umask 077; set -C; cat .env.example > .env)
```

Edit `.env` locally to set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. For CI, set them in the CI secret store instead. Wrangler reads the local file; Bun and Vite don't auto-load it. Keep it out of `public/`, `assets/`, and Git. Never paste a token into chat, package scripts, or command history.

```sh
bun run wrangler whoami
bun run deploy
```

To verify the release bundle without publishing, use `bun run deploy --dry-run`.

The old Cloudflare Global API Key was published in Git history. Removing it from the current source does not invalidate it. Roll it in Cloudflare and do not copy it into `.env`.
