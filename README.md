# Roister

Outbound research pipeline: upload lead CSVs + ICP docs, preprocess and enrich them, and run AI-driven fit checks against your ideal customer profile.

- **Framework:** Next.js (App Router) + Hono API routes
- **Infra:** Vercel (Queues, Blob, Cron), Neon Postgres
- **DB layer:** Drizzle ORM
- **AI:** Google Gemini via Vercel AI SDK
- **Package manager:** pnpm (Node.js 26)

---

## Local Setup

The app uses [Vercel Queues](https://vercel.com/docs/queues) (`queue/v2beta` triggers in `vercel.json`) for its background pipeline — those only run on a live Vercel environment, so the **leads processing pipeline will not move in local setup** (see the [warning below](#3-run-the-dev-server)).

### Prerequisites

These steps are OS-agnostic and work on macOS, Linux, and Windows (via WSL2). All commands are the same everywhere.

| Tool          | Version | Notes                                                                                                  |
| ------------- | ------- | ------------------------------------------------------------------------------------------------------ |
| Node.js       | 22      | Install via your preferred method ([nvm](https://github.com/nvm-sh/nvm), [nvm-windows](https://github.com/coreybutler/nvm-windows), Homebrew, system package manager, or the [official installer](https://nodejs.org/)) |
| pnpm          | 12      | The project pins `pnpm@12.25.1` via `packageManager` — with `devEngines.onFail: "download"`, pnpm auto-downloads itself on first use. Or activate it explicitly with [corepack](https://nodejs.org/api/corepack.html): `corepack enable && corepack prepare pnpm@12.25.1 --activate` |

> **Windows:** use [WSL2](https://learn.microsoft.com/en-us/windows/wsl/install) — native Windows is not supported (`argon2` and the dev toolchain expect a POSIX environment). Run all commands from your WSL shell.
>
> **NixOS:** this repo ships a `flake.nix` providing Node.js 26 and pnpm 12 — run `nix develop` (or add `use flake` to `.envrc` with direnv) and skip the Node/pnpm installs above. If the `argon2` native module fails to load, rebuild it from source: `pnpm rebuild argon2`.

### Setup

**1. Install project dependencies:**

```sh
pnpm install
```

**2. Configure environment variables:**

Copy the example env file to `.env.local` and fill in the values:

```sh
cp .env.example .env.local
```

Then edit `.env.local` and set each variable according to the comments in `.env.example`:

| Variable                                     | Description                                                        |
| -------------------------------------------- | ------------------------------------------------------------------ |
| `DATABASE_URL`                               | Postgres connection string (Neon)                                  |
| `JWT_SECRET`                                 | Secret used to sign auth tokens                                    |
| `ACCESS_TOKEN_EXPIRY` / `REFRESH_TOKEN_EXPIRY` | Token lifetimes (seconds)                                        |
| `BLOB_READ_WRITE_TOKEN`                      | Vercel Blob storage token (uploads)                                |
| `GEMINI_API_KEY`                             | Google Gemini API key (AI stages)                                  |
| `FIT_CHECK_TPM_LIMIT` / `FIT_CHECK_RPM_LIMIT` | Decision-model (gemini-decision-1) free-tier limits: 50k TPM / 200 RPM |
| `CRON_SECRET`                                | Authenticates Vercel Cron Jobs / Schedules against `app/api/cron/*` routes |

The app loads `.env.local` automatically (`next dev` and the Drizzle config both read it).

**3. Run the dev server:**

```sh
pnpm dev
```

The app is served at `http://localhost:3000`.

> **⚠️ Queues do not work locally.** Vercel Queues (`queue/v2beta` triggers) require a live Vercel environment — messages are never delivered to the `app/api/queue/*` routes in local development. This means the **leads processing pipeline will not move in local setup**: uploads and API requests work, but the background stages (preprocess → ICP parsing → prompt generation → fit checks → post-fit evaluation) never get triggered. To exercise the full pipeline, deploy to Vercel (`vercel deploy` or push to the linked Git branch) and run it on the live environment.

**4. Apply database migrations** (in another terminal, once env vars are in place):

```sh
pnpm db:migrate
```

To generate new migrations after schema changes:

```sh
pnpm db:generate
```

---

## Available Scripts

| Script             | Purpose                                              |
| ------------------ | ---------------------------------------------------- |
| `pnpm dev`         | Run the dev server (`next dev`) on `http://localhost:3000` |
| `pnpm build`       | Production build                                     |
| `pnpm typecheck`   | TypeScript type checking (`tsc --noEmit`)            |
| `pnpm check`       | Biome check (lint + format)                          |
| `pnpm format`      | Biome formatting                                     |
| `pnpm lint`        | Biome lint                                           |
| `pnpm test`        | Unit tests (`tsx --test`)                            |
| `pnpm db:generate` | Generate Drizzle migrations from schema changes      |
| `pnpm db:migrate`  | Apply Drizzle migrations to the database             |

