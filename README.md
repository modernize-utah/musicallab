# Musical Lab

Musical Lab is a nonprofit subsidiary of Modernize Utah. The public site is [musicallab.org](https://musicallab.org). Creators pitch musicals. Producers accept a license and receive a frozen copy in their own tenant.

Public pages render on the server. Signed-in pages load their data in the browser. External clients use a Hono API or the MCP server, with an API key. Postgres row-level security is forced on every tenant-owned and user-owned table. The platform tenant is Musical Lab. Each producer is its own tenant.

## Start here

1. Read [docs/setup.md](docs/setup.md) and copy `.env.example` to `.env.local`.
2. Read [docs/development-rules.md](docs/development-rules.md) before adding a feature.
3. Build through the layers in [docs/layers.md](docs/layers.md).

```bash
npm install
npm test
npm run dev
```

The app runs without credentials. Public pages render, and `/app` explains which keys are still missing. Sign-in, the database, and file upload start working after the services in the setup guide are connected.

## Stack

- Next.js App Router on Vercel, with Cache Components
- React Query and Zustand
- Hono at `/api/v1` and an MCP server at `/mcp`
- Prisma Postgres, Prisma, and forced row-level security
- Vercel Blob for private tenant files
- Tailwind CSS, shadcn/ui, and Lucide
- Auth.js database sessions and Modernize Utah sign-in
- Jest and Playwright
