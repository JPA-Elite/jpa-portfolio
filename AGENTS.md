# AGENTS.md

## Project overview

Next.js 15 (App Router) + TypeScript portfolio app with MongoDB, server-rendered pages and route handlers. The Flask/Python implementation has been removed; all application code lives at the repository root. SCSS is compiled to plain CSS for `public/static/`.

## Quick commands

```bash
npm ci                    # install
npm run dev               # frees :3000, compiles SCSS + client TS, then next dev
npm run build             # production build (compiles SCSS + client TS first)
npm start                 # serve the build
npm run typecheck         # tsc --noEmit
npm test                  # vitest unit tests
npm run css:build         # compile SCSS once
npm run css:watch         # recompile on change
npm run js:build          # compile src/client/**/*.ts to public/static/js
npm run js:watch          # recompile client TS on change
npm run catalogs          # regenerate src/constants/catalogs.ts from translations/
npm run migrate -- all    # seed JSON content + admin user (--reset to clear)
```

From the repo root, `make dev`, `make test`, `make typecheck`, `make build`, `make migrate`, `make css-build`, `make css-watch`, `make js-build`, `make js-watch`, `make catalogs` wrap the same commands. All `scripts/*.ts` run through `tsx`.

`predev` runs `scripts/free-port.ts` first: it stops whatever process is listening on port 3000 (so the dev server always binds `:3000` instead of falling back to 3001) and waits for the port to be released.

## Architecture

```
Routes (src/app/**/page.tsx, route.ts)
  → Controllers (src/Controllers/, plain functions)
    → Services (src/Services/)
      → Repositories (src/Repositories/, extend BaseRepository)
```

- Controllers are plain async functions; route handlers load request data with `src/Requests/` validators and return helpers from `src/core/responses.ts`.
- Repositories use the `mongodb` driver directly — no ORM. Collection names live in `src/constants/db_collections.ts` (`MongoCollections`) and must not be renamed.
- Models are plain classes with `to_dict()` / `from_dict()` in `src/Models/`.
- `src/lib/mongodb.ts` owns the pooled client; `src/lib/cache.ts` is the process-local cache.
- Shared page shell: `src/components/site/SitePage.tsx` (SEO, page CSS/JS bundles, header/footer, modals, chatbox). Page context comes from `src/lib/page-context.ts`.
- Host/domain routing and path classification live in `src/site/domains.ts`; the Edge middleware in `src/middleware.ts` applies redirects and forwards `x-pathname`.
- Admin auth uses `src/security/middleware.ts` + session cookies (`src/security/session.ts`); the cookie is an HS256 JWT signed with `SECRET_KEY` (`src/security/jwt.ts`), verified and enforced for `/admin/*` in the Edge middleware (`src/middleware.ts`); OTP and face verification are extra layers checked in the guard and layout. Logout and password changes revoke tokens through the `revoked_sessions` collection (`src/security/session_revocation.ts`); logins are tracked in `admin_sessions` (`src/security/session_registry.ts`) and listed/revoked from Admin Settings; admin APIs are rate limited per user in the shared `rate_limits` collection (`src/security/admin_api_guard.ts`).
- Cloudinary media is served through the tokenized proxy `/api/media/[token]` (`src/Controllers/api/MediaController.ts`, `src/lib/media-token.ts`): HMAC-signed path + hourly-bucketed expiry, own-domain referer allowlist, Cloudinary-only redirects, Range/HEAD and conditional requests, and 24h cache headers. Server-rendered display paths pass URLs through `media_src` / `absolute_media_src` (`src/utils/media-url.ts`); raw Cloudinary URLs stay in MongoDB and admin screens. `MEDIA_PROXY_ENABLED`, `MEDIA_TOKEN_SECRET` and `MEDIA_URL_TTL_SECONDS` control it, and `media_src` falls back to the raw URL when disabled or unconfigured. The legacy `/api/proxy-audio` and `/api/download_song` endpoints now accept only URLs on the configured cloud.

## Static assets and bundles

- First-party assets are served from `public/static/` under `/static/*`.
- `src/data/page-bundles.json` maps page keys to their CSS/JS; `src/components/site/PageAssets.tsx` renders and lazily loads them.
- `src/data/knowledge_base.md` feeds the chat bot and is read from disk at `process.cwd()/src/data/knowledge_base.md`; Next traces it into the build output, so keep the file at that path.

## Client scripts (TypeScript)

- Browser code lives in `src/client/` as TypeScript (`components/`, `constants/`, `interfaces/`, `pages/`, `repositories/`, `services/`, `spinners/`, `utils.ts`).
- `scripts/build-client.ts` transpiles `src/client/**/*.ts` with esbuild to `public/static/js/`, preserving the folder layout, so `page-bundles.json` still points at `js/...` paths.
- Import specifiers keep the `.js` extension (`import { X } from "../services/X.js"`) — the browser loads the emitted file, and the build rewrites those specifiers to the hashed filenames.
- **Per-page bundling.** `scripts/page-bundles.ts` reads `page-bundles.json`; for every page key the build also emits `js/bundles/<page>.<hash>.js`, a single classic script that concatenates all first-party classic scripts in order and appends one esbuild `bundle: true` IIFE containing every `module: true` entry (and its transitive imports). `css/bundles/<page>.<hash>.css` is the matching single stylesheet. `src/lib/page-bundles.ts` returns just that bundle for first-party assets; vendor entries (`plyr`, `adminlte`, CDNs) stay separate and are emitted first; pages fall back to individual files when no bundle key is in the manifest. Shared logic in `scripts/page-bundles.ts` (`styles_for_page`, `scripts_for_page`, `merge_css`, `module_entry_source`) is unit-tested.
- Output filenames are content-hashed (`gallery.<hash>.js`) so browsers fetch fresh assets after every deploy; `npm run build` also minifies them (`prebuild` passes `--minify`), while `npm run dev` keeps them readable.
- Minification only compresses whitespace and syntax: identifier mangling stays disabled (`minifyIdentifiers: false`). Classic scripts share one global scope, so renaming would collide across files (`Identifier 'c' has already been declared`) and hide globals other scripts call (`showTripleLoading`, `hideTripleLoading`); esbuild may still rename inside a module IIFE because that scope is isolated. `tests/client/test_classic_script_globals.test.ts` enforces unique top-level names for classic scripts and forbids module syntax in them.
- `src/data/asset-manifest.json` maps logical bundle paths to their hashed files; `src/lib/page-bundles.ts` resolves every CSS/JS entry through it. The file is generated by `js:build`/`css:build`, gitignored, and `pretypecheck` creates an empty one if missing. Vendor entries (`bootstrap/`, `plyr/`, `pages/admin/adminlte*.js`) are not hashed and pass through unchanged.
- `src/client/` is excluded from `npm run typecheck` while it is migrated: the code is transpile-only, so type errors are not enforced there yet. Do not add client files to the root tsconfig until they typecheck cleanly.
- Never hand-edit generated files in `public/static/js/`; edit `src/client/` and run `npm run js:build`. Output is generated in `predev`/`prebuild` and gitignored; only vendor JS (`bootstrap/`, `plyr/`, `pages/admin/adminlte*.js`) stays tracked.

## Styles (SCSS)

- Author SCSS in `public/static/scss/`; `scripts/build-styles.ts` compiles to `public/static/css/`.
- Shared tokens/functions/mixins live in `scss/abstracts/` — prefer them over raw hex/sizes.
- `themes.scss` is the runtime theme API (`:root[data-theme]` custom properties); SCSS variables are authoring-only.
- Vendor CSS stays plain CSS and is never converted: `css/bootstrap/`, `css/plyr/`, `css/pages/admin/adminlte*.css`.
- Use `@use`/`@forward`, never `@import`. Keep `calc()` inside `min()`/`max()`/`clamp()` wrapped as `#{calc(...)}`.
- Never hand-edit files in `public/static/css/` — edit the SCSS source and run `npm run css:build`. Compiled CSS is content-hashed (`styles.<hash>.css`), minified by `npm run build` (`--minify`), generated at build time (`predev`/`prebuild`) and gitignored; only vendor CSS stays tracked. Every page key also gets one combined `css/bundles/<page>.<hash>.css` containing the ordered first-party head/page/tail styles (with `@charset`/`@import` hoisted); vendor CSS is linked separately.

## i18n

- `translations/<locale>/LC_MESSAGES/messages.po` is the source of truth.
- `scripts/build-catalogs.mjs` generates `src/constants/catalogs.ts`; `gettext(msgid, locale)` resolves strings.
- Locale comes from the `lang` cookie, then `Accept-Language`; `/change_language/<code>` sets it.

## Database

- MongoDB; collection names in `src/constants/db_collections.ts`.
- Seed content lives in `src/data/*.json` and is inserted on first read via `SeedService`.
- Data/admin migrations: `npm run migrate -- <gallery.json|music.json|vlog.json|project.json|users|all> [--reset]`.

## Testing

- `npm test` runs **vitest** (`tests/**/*.test.ts`, Node) **and Playwright** (`tests/frontend/**/*.spec.ts`, Chromium) and includes both in the totals.
- **Vitest:** `npm run test:unit`. Prefer unit tests for pure logic (validation, hashing, domain rules, text helpers); repositories/services need MongoDB, so keep mocks local. `tests/frontend/` is excluded from vitest.
- **Playwright:** `npm run test:playwright`. Config is `playwright.config.ts` (TypeScript, no `.js`/`.mjs`); `testMatch` is `**/*.spec.ts`. `webServer` runs `npm run build && npx tsx tests/frontend/mock-server.ts`, `workers: 1`, no retries; `globalTeardown` removes `test-results/`. Browser must be installed once: `npm run test:playwright:install` (`playwright install chromium`; `npm test` runs it in `pretest`). The **TypeScript mock server** `tests/frontend/mock-server.ts` (no Python, no `.js`/`.mjs`) starts **mongodb-memory-server**, runs `npm run migrate -- all`, spawns `next start`, and shares `SECRET_KEY` (`playwright-test-secret`). It also sets test-only media proxy defaults (`CLOUDINARY_CLOUD_NAME=duwyfmk8t`, `MEDIA_PROXY_ENABLED=true`, `MEDIA_TOKEN_SECRET=playwright-test-media-secret`) so proxied media URLs are exercised even without `.env.local`, as in CI. Admin-panel tests sign a session with `tests/frontend/support/admin-session.ts` (`encode_session`, `portfolio_session`, `role=admin`, `face_verified=true`) — `tests/frontend/support/admin-page.ts` `openAdminPage`. Frontend coverage spans every landing page and every admin page.
- Playwright starts the app with `HCAPTCHA_ENABLED=true` (unless `PLAYWRIGHT_HCAPTCHA=0`); set `HCAPTCHA_SITE_KEY`, `PLAYWRIGHT_PORT`, `PLAYWRIGHT_BASE_URL`, `PLAYWRIGHT_HCAPTCHA`. `tests/frontend/support/test.ts` extends `@playwright/test`, adds a `console_problems` fixture, `expect_no_hydration_errors`, and filters known noise (favicon 404, Speed Insights, hCaptcha localhost/init warnings).
- Test files must use a single blank line between classes, functions and methods, no trailing spaces, exactly one newline at the end, and must not strip spaces inside intentional test data strings.
- Run `npm test` and `npm run typecheck` before finishing when logic changes.

## Notable constraints

- **No comments in code.**
- `Music.CATEGORIES` is a fixed list in the model/constants.
- Do not rename DB collection names.
- Mobile responsiveness is required for all new pages: verify the `1024px`, `900px`, `768px` and `480px` breakpoints whenever desktop CSS/templates/JS change.
- **Never modify existing cache key names** used with `src/lib/cache.ts` (for example `admin_page_*`, rate-limit and OTP keys) — cached entries must keep matching their clearers.
- Secrets live in `.env.local` (never committed); keep `.env.example` in sync.
- **Deployment target is Vercel** with the app at the repo root (no Root Directory override); `vercel.json` runs `npm ci` + `npm run build` so SCSS and client TS are compiled on deploy. There is no Docker/container setup — do not reintroduce a Dockerfile or compose files.
- Clean up temporary files once changes are verified.
