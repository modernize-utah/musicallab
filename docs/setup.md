# Setup

Node.js 24 or newer is required. The template uses npm.

```bash
npm install
cp .env.example .env.local
npm test
npm run dev
```

`npm install` generates the Prisma client. The dev server opens at `http://localhost:3000`. Leave the placeholder values in `.env.local` until you provision the services below. Do not commit `.env.local`.

## Choose a Vercel team

The Vercel CLI will not pick a team for you. From `vercel teams ls`, choose the team that should own the app, then link this directory:

```bash
vercel link --scope <team-slug> --yes
```

## Postgres

Prisma Postgres is the database. Put its connection string in `DATABASE_URL`. When you also have a direct connection string, put that in `DATABASE_URL_UNPOOLED`. Migrations use `DATABASE_URL_UNPOOLED` when it is set, and `DATABASE_URL` otherwise. The running app uses `DATABASE_URL_POOLED` when it is set, and `DATABASE_URL` otherwise.

Apply the checked-in migration and seed the demo tenant:

```bash
npm run db:migrate
npm run db:seed
```

The demo community slug is `demo`.

## Authentication

People sign in with Modernize Utah. Set:

```bash
AUTH_SECRET=<output of npx auth secret>
AUTH_URL=https://your-domain
MU_AUTH_CLIENT_ID=muc_...
MU_AUTH_CLIENT_SECRET=mus_...
```

Register `https://your-domain/api/auth/callback/mu-auth` as a callback on the Modernize Utah account. The host must be an approved domain. `/sign-in` stays on the setup card until `AUTH_SECRET`, `DATABASE_URL`, `MU_AUTH_CLIENT_ID`, and `MU_AUTH_CLIENT_SECRET` are set.

Resend is still used for community invites, guardian notices, and optional message mail:

```bash
AUTH_RESEND_KEY=re_...
EMAIL_FROM="Musical beta <you@your-domain>"
```

A signed-in person creates a community from `/app`. That inserts the tenant row, an owner membership, and an owner role. There is no identity webhook.

## Blob

Create a private Blob store and connect it to the project. Production reads `BLOB_STORE_ID` through Vercel OIDC. Local uploads also need `BLOB_READ_WRITE_TOKEN` in `.env.local`.

Files are stored under `tenants/<tenantId>/`. The browser uploads through `POST /api/bff/files` as `multipart/form-data` with a `file` field.

## Tenant subdomains

`NEXT_PUBLIC_ROOT_DOMAIN` is the site apex, such as `example.com`. A host of `acme.example.com` loads that tenant's public brand on the server. `localhost` without a subdomain does not select a tenant.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Next.js dev server |
| `npm test` | Jest |
| `npm run test:e2e` | Playwright. Installs a browser on first run via `npx playwright install chromium` |
| `npm run db:migrate` | Apply SQL migrations |
| `npm run db:migrate:dev` | Create a new migration after a schema change |
| `npm run db:seed` | Insert the demo tenant when `DATABASE_URL` is set |
| `npx tsx scripts/create-api-key.ts <tenantId> [name]` | Print a new API key once |

The key script prints the raw token in your terminal. Only the hash is stored.
