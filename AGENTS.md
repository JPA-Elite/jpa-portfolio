# AGENTS.md

## Project overview

Next.js 15 (App Router) + TypeScript portfolio app with MongoDB, server-rendered pages and route handlers. The Flask/Python implementation has been removed; all application code lives at the repository root. SCSS is compiled to plain CSS for `public/static/`.

## Quick commands

```bash
npm ci                    # install
npm run dev               # next dev on :3000 (compiles SCSS + client TS first)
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
- Admin auth uses `src/security/middleware.ts` + session cookies (`src/security/session.ts`); OTP and face verification are optional extra layers.

## Static assets and bundles

- First-party assets are served from `public/static/` under `/static/*`.
- `src/data/page-bundles.json` maps page keys to their CSS/JS; `src/components/site/PageAssets.tsx` renders and lazily loads them.
- `src/data/knowledge_base.md` feeds the chat bot and is read from disk at `process.cwd()/src/data/knowledge_base.md`; Next traces it into the build output, so keep the file at that path.

## Client scripts (TypeScript)

- Browser code lives in `src/client/` as TypeScript (`components/`, `constants/`, `interfaces/`, `pages/`, `repositories/`, `services/`, `spinners/`, `utils.ts`).
- `scripts/build-client.ts` transpiles `src/client/**/*.ts` with esbuild (no bundling) to `public/static/js/`, preserving the folder layout, so `page-bundles.json` still points at `js/...` paths.
- Import specifiers keep the `.js` extension (`import { X } from "../services/X.js"`) — the browser loads the emitted file, and esbuild leaves specifiers untouched.
- `src/client/` is excluded from `npm run typecheck` while it is migrated: the code is transpile-only, so type errors are not enforced there yet. Do not add client files to the root tsconfig until they typecheck cleanly.
- Never hand-edit generated files in `public/static/js/`; edit `src/client/` and run `npm run js:build`. Output is generated in `predev`/`prebuild` and gitignored; only vendor JS (`bootstrap/`, `plyr/`, `pages/admin/adminlte*.js`) stays tracked.

## Styles (SCSS)

- Author SCSS in `public/static/scss/`; `scripts/build-styles.ts` compiles to `public/static/css/`.
- Shared tokens/functions/mixins live in `scss/abstracts/` — prefer them over raw hex/sizes.
- `themes.scss` is the runtime theme API (`:root[data-theme]` custom properties); SCSS variables are authoring-only.
- Vendor CSS stays plain CSS and is never converted: `css/bootstrap/`, `css/plyr/`, `css/pages/admin/adminlte*.css`.
- Use `@use`/`@forward`, never `@import`. Keep `calc()` inside `min()`/`max()`/`clamp()` wrapped as `#{calc(...)}`.
- Never hand-edit files in `public/static/css/` — edit the SCSS source and run `npm run css:build`. Compiled CSS is generated at build time (`predev`/`prebuild`) and is gitignored; only vendor CSS stays tracked.

## i18n

- `translations/<locale>/LC_MESSAGES/messages.po` is the source of truth.
- `scripts/build-catalogs.mjs` generates `src/constants/catalogs.ts`; `gettext(msgid, locale)` resolves strings.
- Locale comes from the `lang` cookie, then `Accept-Language`; `/change_language/<code>` sets it.

## Database

- MongoDB; collection names in `src/constants/db_collections.ts`.
- Seed content lives in `src/data/*.json` and is inserted on first read via `SeedService`.
- Data/admin migrations: `npm run migrate -- <gallery.json|music.json|vlog.json|project.json|users|all> [--reset]`.

## Testing

- `vitest` with `tests/**/*.test.ts`; run `npm test`.
- Prefer unit tests for pure logic (validation, hashing, domain rules, text helpers); repositories/services need MongoDB, so keep mocks local.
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
