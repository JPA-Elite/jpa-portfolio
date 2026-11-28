# My Portfolio App

A server-rendered portfolio built with Next.js (App Router), TypeScript and MongoDB. The former Flask implementation has been fully replaced; the app is the repository root.

## PREREQUISITES

- Node.js **22**
- A MongoDB database (local or Atlas)
- Optional: a Vercel account for deployment

## SETUP

```bash
cp .env.example .env.local   # fill in MONGO_URI, MONGO_DB, SECRET_KEY, ...
npm ci
npm run migrate -- all       # first run only: seeds JSON content + the admin user
npm run dev                  # http://localhost:3000
```

`npm run dev` and `npm run build` recompile the SCSS sources in `public/static/scss/` and the client TypeScript in `src/client/` first.

## SCRIPTS

Run from the repo root (or use the matching `make` targets):

| Command | Description |
| --- | --- |
| `npm run dev` | Stops any process on port 3000, then starts the Next dev server with hot reload |
| `npm run build` | Production build (compiles SCSS + client TS first) |
| `npm start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests + Playwright frontend tests (installs Chromium via `pretest`) |
| `npm run css:build` / `css:watch` | Compile SCSS once / on change (`--minify` for production output) |
| `npm run js:build` / `js:watch` | Compile `src/client/**/*.ts` to `public/static/js/` once / on change (`--minify` for production output) |
| `npm run catalogs` | Regenerate `src/constants/catalogs.ts` from `translations/*/messages.po` |
| `npm run migrate -- <name>` | Migrate JSON data (`gallery.json`, `music.json`, `vlog.json`, `project.json`), `users`, or `all`; add `--reset` to clear first |

## STRUCTURE

```text
src/app/          App Router pages, admin panel, API route handlers
src/Controllers/  request handling (plain functions)
src/Services/     business logic
src/Repositories/ MongoDB access (extend BaseRepository)
src/Requests/     validation
src/security/     session, admin auth, DDoS guard, hCaptcha
src/site/         domain routing, SEO metadata, sitemap helpers
src/lib/          env/Mongo client, cache, page context, visit tracking
src/client/       browser TypeScript (compiled by esbuild to public/static/js)
public/static/    CSS/JS/images/documents served at /static/*
translations/     gettext catalogs used to generate src/constants/catalogs.ts
```

Pages resolve host-aware context (`get_page_context`) and render the shared `SitePage` shell, which wires SEO tags, page CSS/JS bundles, overlays and deferred scripts. All first-party styles are SCSS in `public/static/scss/` and all first-party browser scripts are TypeScript in `src/client/`; the compiled CSS and JS in `public/static/` are generated with content-hashed filenames (minified in production builds) and resolved through `src/data/asset-manifest.json`, so hand-editing them is not allowed — edit the sources and rebuild. Every page key is additionally compiled into a single hashed `css/bundles/<page>.<hash>.css` and `js/bundles/<page>.<hash>.js`, so each page loads one first-party stylesheet and one first-party script (vendor files stay separate).

## LOCAL DOMAINS

Hostname routing lives in `src/site/domains.ts`:

- Professional: `http://professional.jpastack.local:3000`
- Social: `http://jpastack.local:3000` or `http://social.jpastack.local:3000`
- Admin: `http://config.jpastack.local:3000`

Add these to your hosts file to use them:

```text
127.0.0.1 jpastack.local
127.0.0.1 professional.jpastack.local
127.0.0.1 social.jpastack.local
127.0.0.1 config.jpastack.local
```

Unknown hosts (e.g. `127.0.0.1`) skip domain routing, so they are fine for quick checks.

## TRANSLATIONS

Source catalogs are `translations/<locale>/LC_MESSAGES/messages.po`. After editing them run `npm run catalogs`, which writes the typed catalog consumed by `gettext()`. Do not edit `src/constants/catalogs.ts` by hand.

## SEO

Page metadata lives in `src/site/seo.ts` (`SITE_DEFAULTS`, `PAGE_SEO`, host-aware canonical/robots rules). `/sitemap.xml` and `/robots.txt` are route handlers: the professional host lists only `/portfolio`, `/build` and active `/apps/<slug>` pages; the social host lists its public paths plus active apps.

## TESTS

```bash
npm test          # Vitest + Playwright
npm run test:unit # Vitest only
npm run test:playwright
npm run test:playwright:install
npm run typecheck
```

## DEPLOY (VERCEL)

Import the repository at vercel.com → New Project (framework preset: Next.js); the app is the repo root, so no Root Directory override is needed. `vercel.json` pins `npm ci` and `npm run build`, which compiles the SCSS and client TypeScript before `next build`.

1. Import the repo at vercel.com → New Project.
2. Copy every key from `.env.example` into the project's Environment Variables (Production and Preview). `MONGO_URI`, `MONGO_DB`, `SECRET_KEY`, `SITE_URL`, Cloudinary, SMTP, hCaptcha and Gemini keys are needed for full functionality.
3. Allow the deployment to reach MongoDB (for Atlas: Network Access → `0.0.0.0/0` or Vercel egress IPs).
4. Seed the production database once from your machine: `npm run migrate -- all`.

Notes:

- `.env.local` is never uploaded; Vercel reads the project environment variables instead.
- Serverless request bodies are capped at 4.5 MB, so very large admin media uploads fail on Vercel — upload big files through Cloudinary and store the URL.
- Pages that read cookies/headers are dynamic, so content comes from MongoDB on every request; no static build data to refresh.
- Function instances are short-lived and per-instance, so the in-process cache and DDoS counters reset between invocations. Front the deployment with Cloudflare for shared edge rate limiting.

## DDoS / ABUSE PROTECTION

`src/security/ddos_guard.ts` provides per-IP rate limits (global + sensitive endpoints), admin login throttling, comment/like spam throttling and media proxy/download throttling. It is wired through the route handlers and middleware.

- App-level limits do not stop volumetric DDoS; put Cloudflare in front of production with Bot Fight Mode, WAF rules, rate limiting and (during attacks) Under Attack Mode.
- Multi-instance deployments: limits are in-process per instance. Enforce shared limits at the edge (Cloudflare) or add a shared cache store.
- Tuning env vars: `DDOS_GUARD_ENABLED`, `DDOS_GUARD_GLOBAL_BURST_LIMIT/WINDOW`, `DDOS_GUARD_GLOBAL_SUSTAINED_LIMIT/WINDOW`, `DDOS_GUARD_MEDIA_*`, `DDOS_GUARD_ENGAGEMENT_*`, `DDOS_GUARD_ADMIN_LOGIN_LIMIT/WINDOW`. Defaults live in `ddos_guard.ts`.
