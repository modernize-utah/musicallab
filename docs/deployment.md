# Deployment

The project is a Next.js app on Vercel. `vercel.ts` sets the framework and the build command. The build generates the Prisma client and then runs `next build`.

## Project

From the team you chose in [setup.md](setup.md):

```bash
vercel link --scope <team-slug> --yes
```

The database is Prisma Postgres. Set `DATABASE_URL` to its connection string. Set `DATABASE_URL_UNPOOLED` when you have a direct connection string for migrations. Create a private Blob store in the project and connect it. Pull the variables locally with `vercel env pull .env.local --yes`. Production already receives the variables that are configured on the Vercel project.

Set these yourself if the integration did not:

- `AUTH_SECRET` = a long random string, stored as a secret
- `AUTH_URL` = the production origin, such as `https://musicaldraft.app`
- `MU_AUTH_CLIENT_ID` = the Modernize Utah client id
- `MU_AUTH_CLIENT_SECRET` = the Modernize Utah client secret, stored as a secret
- `AUTH_RESEND_KEY` = the Resend API key
- `EMAIL_FROM` = the verified sender
- `NEXT_PUBLIC_APP_URL` = the production origin
- `NEXT_PUBLIC_ROOT_DOMAIN` = the apex domain, without a community label

The Modernize Utah callback must be exactly `https://<production host>/api/auth/callback/mu-auth`.

Add the same public values to Preview if preview deployments should sign in.

## Database

Apply migrations as part of release, against the unpooled URL:

```bash
npm run db:migrate
```

Do this before traffic uses a new required column. `npm run db:seed` is for a fresh environment that should contain the demo tenant. It is not part of every production deploy.

## Domains

Attach the apex and a wildcard `*.example.com` if each tenant has a subdomain. Point `NEXT_PUBLIC_ROOT_DOMAIN` at `example.com`. The home page then loads `acme.example.com` as the Acme brand.

## Checks

On a preview deployment:

1. Open `/` and confirm the server-rendered heading.
2. Sign in with Modernize Utah.
3. Create a project in community A and confirm community B cannot see it.
4. Call `GET /api/v1/projects` with an API key from `scripts/create-api-key.ts`.
5. Upload a file at `POST /api/bff/files` and confirm the object key starts with `tenants/<tenantId>/`.

## Local production build

```bash
npm run build
npm start
```

The build does not need a live database. Runtime routes that touch Postgres return 503 until `DATABASE_URL` is present.
