# sitewatch

A personal status page. It shows whether each of my sites is up right now, with uptime and incident history.

A GitHub Actions cron requests every site, follows redirects, and writes one row per check to Postgres. The SvelteKit site reads those rows and is public and read-only.

## Watched sites

The one list of sites lives in [`src/lib/sites.config.ts`](src/lib/sites.config.ts), along with the timeout, redirect limit and retention period.

These URLs could not be confirmed from the repos and need a look:

| Site                         | URL in config                  | Why it is marked                                                        |
| ---------------------------- | ------------------------------ | ----------------------------------------------------------------------- |
| Sitch                        | `https://sitch.asternberg.xyz` | No repo config names it. `sitch-replacement.vercel.app` redirects here. |
| Anthology                    | none, disabled                 | No production URL in the repo.                                          |
| Drinks menu                  | none, disabled                 | `astro.config.mjs` still has the placeholder `https://example.com`.     |
| Links (linktree-replacement) | none, disabled                 | No production URL in the repo.                                          |

Disabled sites stay in the config but are not checked or shown. Give them a `url` and remove `enabled: false` to start watching them.

## How a check is judged

Each check records the time, final HTTP status, response time, every redirect hop, the final URL, and whether it counts as up.

| Result                                                                                        | Counts as |
| --------------------------------------------------------------------------------------------- | --------- |
| 2xx                                                                                           | up        |
| Redirects ending in a 2xx at the expected place (`expect` in the config, defaulting to `url`) | up        |
| Redirects ending anywhere else, or more than 10 hops                                          | down      |
| 4xx or 5xx                                                                                    | down      |
| Timeout (15 seconds for the whole redirect chain)                                             | down      |
| TLS, DNS or connection error                                                                  | down      |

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

[`.github/workflows/checks.yml`](.github/workflows/checks.yml) runs every 10 minutes and on manual dispatch. **It does nothing until you add a repository secret named `DATABASE_URL`** (Settings, Secrets and variables, Actions). Until then each run prints a notice and skips its steps. Once the secret exists, each run applies migrations and then checks every site.

GitHub runs scheduled workflows on a best-effort basis, so runs can start late or occasionally be skipped. GitHub also disables scheduled workflows in public repos after 60 days without repository activity; re-enable it from the Actions tab if that happens.

## Deployment

The site uses `@sveltejs/adapter-vercel`. On Vercel, import the repo with the SvelteKit preset and set `DATABASE_URL` (and optionally `PUBLIC_SITE_URL`). Use the same database as the checker secret. Hosting for Postgres is not chosen yet; any provider that gives a standard connection string works.
