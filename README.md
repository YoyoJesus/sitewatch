# sitewatch

A personal status page. It shows whether each of my sites is up right now, with uptime and incident history.

A GitHub Actions cron requests every site, follows redirects, and writes one row per check to Postgres. The SvelteKit site reads those rows and is public and read-only.

## Watched sites

The one list of sites lives in [`src/lib/sites.config.ts`](src/lib/sites.config.ts), along with the timeout, redirect limit and retention period.

Some sites are served from two domains (resume and sitch on both `asternberg.xyz` and `yoyojesus.xyz`). Each domain is its own entry, because each can fail on its own, for example through DNS.

Disabled sites stay in the config but are not checked or shown. Give them a `url` and remove `enabled: false` to start watching them.

## How a check is judged

Each check records the time, final HTTP status, response time, every redirect hop, the final URL, and whether it counts as up.

| Result                                                                                        | Counts as |
| --------------------------------------------------------------------------------------------- | --------- |
| 2xx                                                                                           | up        |
| Redirects ending in a 2xx at the expected place (`expect` in the config, defaulting to `url`) | up        |
| Redirects ending anywhere else, or more than 10 hops                                          | down      |
| 4xx or 5xx                                                                                    | down      |
| Timeout (15 seconds for the redirect chain and any probes)                                    | down      |
| TLS, DNS or connection error                                                                  | down      |
| A probe that gets an unexpected status or is missing its expected text                        | down      |

A page can load while the app behind it is broken. For example, a sign-in page that renders without touching the database still returns 200 when the database is down. For those sites, add `probes` to the config entry: extra requests made after the main page passes, each with the status codes that mean it works and, optionally, text the body must contain. POST probes send their form fields and the site's origin as the `Origin` header. Anthology uses one that signs in with a wrong password and expects a 400 (or 429 when rate limited), so a 500 from the backend counts as down.

Uptime is the share of checks that were up in the last 24 hours, 7 days and 30 days. An incident is a run of consecutive down checks, from the first failing check to the next good one. Rows older than 90 days are deleted after each checker run.

## Development

Requires Node 22.12 or newer.

```sh
npm install
cp .env.example .env
npm run db:local     # starts Postgres 17 on port 54329, data in .pgdata/ (leave it running)
npm run db:migrate   # in a second terminal
npm run checks       # check every site once and store the results
npm run dev
```

`npm run db:local` uses the `embedded-postgres` package, which downloads Postgres binaries through npm, so no Docker or system Postgres is needed. Any other Postgres works too: point `DATABASE_URL` at it.

| Command               | Purpose                                                                 |
| --------------------- | ----------------------------------------------------------------------- |
| `npm run dev`         | Dev server                                                              |
| `npm run check`       | Type check                                                              |
| `npm run lint`        | Prettier check                                                          |
| `npm run format`      | Format                                                                  |
| `npm test`            | Unit tests. DB-backed tests also run when `DATABASE_URL` is set.        |
| `npm run build`       | Production build                                                        |
| `npm run checks`      | Run the checker once. `-- --dry-run` prints results without a database. |
| `npm run db:generate` | Create a migration after changing `src/lib/server/db/schema.ts`         |
| `npm run db:migrate`  | Apply migrations in `drizzle/`                                          |

## Environment

See [`.env.example`](.env.example).

| Variable          | Used by                   | Notes                                                                                                     |
| ----------------- | ------------------------- | --------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`    | site, checker, migrations | Postgres connection string                                                                                |
| `PUBLIC_SITE_URL` | site                      | Optional public origin for canonical and Open Graph tags. The status page's domain is only ever set here. |

## Scheduled checks

[`.github/workflows/checks.yml`](.github/workflows/checks.yml) is scheduled every hour at 17 minutes past and also runs on manual dispatch. GitHub runs scheduled workflows on a best-effort basis, so runs can start late or be skipped when Actions is busy. **It does nothing until you add a repository secret named `DATABASE_URL`** (Settings, Secrets and variables, Actions). Until then each run prints a notice and skips its steps. Once the secret exists, each run applies migrations and then checks every site.

GitHub runs scheduled workflows on a best-effort basis, so runs can start late or occasionally be skipped. GitHub also disables scheduled workflows in public repos after 60 days without repository activity; re-enable it from the Actions tab if that happens.

## Deploy to Vercel

### Sharing a database with other apps

Everything sitewatch creates lives in its own Postgres schema, `sitewatch` (the `checks` table), plus its migration history in `drizzle.__sitewatch_migrations`. Drizzle's default `drizzle.__drizzle_migrations` table is left to other apps, and `drizzle.config.ts` filters to the `sitewatch` schema, so sitewatch's Drizzle commands never touch another app's tables. That makes it safe to point `DATABASE_URL` at a database another Drizzle app already uses.

The site uses `@sveltejs/adapter-vercel` on the Node 24 runtime. No `vercel.json` is needed.

1. Create a Postgres database with any provider (Neon, Supabase, Vercel Marketplace Postgres, and so on). If it offers a pooled connection string, use that one: the client already disables prepared statements so transaction-mode poolers work. Include `sslmode=require` if the provider expects TLS.
2. Apply the migrations once from your machine: `DATABASE_URL=<connection string> npm run db:migrate`. The scheduled workflow also applies them on every run.
3. In Vercel, import the GitHub repo. The SvelteKit preset is detected; keep the default build command and output settings.
4. In the Vercel project's environment variables, set `DATABASE_URL` for Production (and Preview if you want previews to show data). Optionally set `PUBLIC_SITE_URL` to the page's public origin.
5. Add the same `DATABASE_URL` as a GitHub Actions repository secret so the checker can write to it, then run the **Uptime checks** workflow once from the Actions tab to fill in the first rows.
6. Point your domain at the Vercel project in Vercel's domain settings.

Pages are cached at Vercel's edge for 60 seconds, so a request does not hit the database on every view. If `DATABASE_URL` is missing or the database is unreachable, the page shows a notice instead of failing.
