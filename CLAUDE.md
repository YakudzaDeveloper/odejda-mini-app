# Odejda — Telegram Mini App (kiyim-kechak do'koni)

> **Qisqacha (o'zbekcha):** Loyiha nomi — `odejda-mini-app`. Production manzil —
> https://odejda-mini-app-seven.vercel.app . Deploy buyrug'i:
> `npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"`. Foydalanuvchi uchun qo'llanma — `QOLLANMA.md`.

@AGENTS.md

## Project

| | |
|---|---|
| Vercel project name | `odejda-mini-app` |
| Vercel team (scope) | `azamatdev1` (Hobby) |
| Vercel IDs | projectId `prj_Dxa4wAwW8rDC9rWAHonPXX5L49xF`, orgId `team_tTJsDEGb0281Uz64P3TeIZKV` |
| Production URL | https://odejda-mini-app-seven.vercel.app |
| Telegram bot | [@odejda_newbot](https://t.me/odejda_newbot) |
| GitHub | `YakudzaDeveloper/odejda-mini-app`, work branch `claude/fervent-fermi-lfjtvf` |
| Languages | 4 UI/bot languages: **Uzbek (Latin, default)**, **Karakalpak (Latin 2016)**, **Russian**, **English**. Users switch in Profile → Til (first open shows a picker). Uzbek: use `ʻ` (U+02BB) in oʻ/gʻ and `ʼ` for tutuq belgisi. Karakalpak texts follow the `qaraqalpaq-tili` skill rules. |

## Deploy (production)

```bash
export VERCEL_TOKEN=proxyinjected   # see note below
npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
```

- In Claude Code cloud sessions the real Vercel token is saved as a **network secret for `api.vercel.com`**
  and injected by the proxy. `VERCEL_TOKEN` only needs a placeholder. The Vercel CLI rejects tokens that
  contain `-`, so use something like `proxyinjected`.
- On a fresh clone (no `.vercel/project.json`) link first:
  `npx vercel link --yes --project odejda-mini-app --token "$VERCEL_TOKEN"`
  (or export `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` with the IDs above).
- Vercel builds remotely (`next build`). Env var changes only apply after a **new deploy**.
- After every deploy verify: `curl -s https://odejda-mini-app-seven.vercel.app/api/health`
  (should be `"db":"ok"`, `"blob":"configured"`, bot + webhook info once set up).
- Always run `npx tsc --noEmit` and `npx next build` locally before deploying.

## Environment variables (Vercel → production)

| Name | Purpose |
|---|---|
| `DATABASE_URL` | Neon Postgres. Added automatically by the Neon marketplace integration (region fra1). |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store `odejda-media` (fra1, public) for product/banner images. |
| `APP_SECRET` | Encrypts the bot token stored in DB, derives the webhook secret and signs private file URLs. **Never change** — the stored bot token would become unreadable (then re-run bot setup). |
| `SETUP_CODE` | One-time code for `/setup?code=…` (first bot connection). Useless after an owner exists. |
| `CRON_SECRET` | Auth for Vercel Cron → `/api/cron/daily`. |
| `TELEGRAM_BOT_TOKEN` | Optional. Overrides the token stored in DB. |
| `OWNER_IDS` | Optional. Comma-separated Telegram user IDs that are always owners. |
| `APP_URL` | Optional. Overrides the public base URL (default: `VERCEL_PROJECT_PRODUCTION_URL`). |

## Architecture

- **Next.js 16.5 App Router** with `cacheComponents` + `partialPrefetching` (defaults of this version),
  React 19.3, Tailwind CSS v4 (`@tailwindcss/turbopack`), TypeScript. This Next.js differs from older
  versions — read `node_modules/next/dist/docs/` before touching Next-specific APIs.
- **UI is client-rendered.** `src/app/layout.tsx` wraps everything in `<AppRoot>`
  (`src/components/telegram/AppRoot.tsx`), which uses `use(browser())`, waits for the self-hosted
  Telegram SDK (`public/telegram-web-app.js`), boots stores, theme, BackButton and start params.
- Telegram helpers: `src/lib/client/tg.ts`; native MainButton manager: `src/components/telegram/MainButton.tsx`
  (renders an in-page fallback button outside Telegram).
- Theme: `src/lib/client/theme.ts` (light/dark from Telegram + admin accent: `mono` | `telegram` | `#hex`).
- State: zustand stores in `src/lib/client/store.ts` (catalog cached in localStorage; cart and favorites are
  synced to Telegram CloudStorage). Demo products (`isDemo`) are visible **only to admins**.
- **Server**: route handlers in `src/app/api/**`, wrapped with `api()` from `src/lib/server/errors.ts`
  (forces dynamic rendering, rethrows Next internals). Business logic in `src/lib/server/**`.
- **DB**: `pg` Pool + `attachDatabasePool` (`src/lib/server/db.ts`). Schema is created/updated automatically
  on first query per instance (`src/lib/server/schema.ts`). **Bump `SCHEMA_VERSION`** whenever SQL changes
  (all statements must stay idempotent). Demo data seeded once (`src/lib/server/demo.ts`).
- **Auth**: `Authorization: tma <initData>` validated with the bot token (`src/lib/server/auth.ts`).
  Roles in table `admins` (`owner` | `admin`).
- **Bot**: token saved encrypted in `app_config` (key `bot`) via `/setup` or Admin → Settings → Bot.
  `configureBot()` sets webhook (`/api/telegram/webhook`, secret header), menu button, commands, descriptions.
  Owner claim link: `t.me/<bot>?start=owner_<code>`; manager invites: `?start=inv_<code>`.
  **Bump `BOT_SETUP_VERSION`** (`src/lib/server/bot.ts`) when commands/descriptions/menu change: the connected
  bot then re-runs `configureBot()` once by itself (triggered by webhook, app open, `/api/health` or cron;
  `/api/health` shows `bot.setupVersion`).
- **i18n** (`src/lib/i18n/`): `ui/uz.ts` is the master dictionary (`Dict` type) — `kaa.ts`, `ru.ts`, `en.ts`
  must match it (tsc enforces). Server texts (API errors, bot messages) in `i18n/server.ts`. Every new UI
  string goes into **all 4** dictionaries.
  - Client: `useT()` from `src/lib/client/lang.ts` → `t`, `money`, `date`, `title(p)`, `desc(p)`, `cat(c)`,
    `st(settings, key)`, `color(name)`, `reason(token)`; `<Rich>` renders `{b}…{/b}` / `{key}` templates.
    Language store `useLang` (localStorage `odejda:lang`); `api()` sends `x-lang` header.
  - Server: `ApiError` carries an error **key** (`errors.bad("phoneRequired")`), translated in `jsonError()`
    by `x-lang`. Bot/notifications use `users.lang` (set via `POST /api/session {lang}`), fallback Telegram
    `language_code`. Chat menu button/commands follow the user's language (`applyChatLang`).
  - Content: base language is Uzbek; translations in `i18n jsonb` columns (products title/description,
    categories name, banners title/subtitle) and `settings.i18n` (tagline, about, notes, address, hours,
    size guide). Admin forms have a «Boshqa tillarda» editor (`TranslationsEditor` in `components/admin/bits.tsx`).
    Empty translation → base text. System reasons are tokens (`@expired`, `@out_of_stock`, …) translated per reader.
- **Orders**: `src/lib/server/orders.ts` (state machine, per-size stock reserved at creation, restored on cancel;
  promo codes; card-transfer payment with receipt). Telegram notifications + inline admin buttons:
  `src/lib/server/notify.ts`, callbacks handled in `src/lib/server/bot.ts`.
- **Catalog** is served in one request (`/api/catalog`, CDN `s-maxage=15, swr=1d`, purged with cache tag `catalog`).
- Region `fra1` (`vercel.json`), daily cron at 22:00 UTC (auto-cancel unpaid orders).

## Local development & tests

```bash
# Postgres (preinstalled in the cloud container)
pg_ctlcluster 16 main start
su postgres -c "psql -c \"CREATE USER odejda WITH PASSWORD 'odejda' SUPERUSER;\" -c 'CREATE DATABASE odejda OWNER odejda;'"
# Mock Telegram Bot API on :8081
node tests/mock-telegram.mjs &
# App (BLOB_READ_WRITE_TOKEN empty → images stored in DB)
export DATABASE_URL=postgres://odejda:odejda@localhost:5432/odejda APP_SECRET=local-test-secret \
  SETUP_CODE=test-setup-code TELEGRAM_API_URL=http://localhost:8081 CRON_SECRET=cron-local BLOB_READ_WRITE_TOKEN=
npx next build && npx next start -p 3000 &
# Full E2E in a Telegram simulator (iframe harness with native MainButton/BackButton)
SHOTS_DIR=/tmp/shots node tests/e2e.cjs
```

The E2E test drives setup → owner claim → first-run language picker → admin settings/product → customer
purchase → receipt → admin confirms via Telegram callback → completion → review → admin product translations →
Russian customer (bot + UI + API errors + order notifications) → switching to Karakalpak and English, and saves
screenshots (45 checks).
