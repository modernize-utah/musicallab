# Authentication

People sign in with Auth.js and a Resend magic link. Machines call the API or MCP with a `wak_` API key.

## People

`/sign-in` asks for an email address. Resend sends one link. There is no password, Google, or passkey provider.

Auth.js owns `User`, `Account`, `Session`, and `VerificationToken`. Sessions are stored in the database. `AUTH_SECRET` signs the session cookie. The same Resend key sends magic links, community invites, guardian notices, and optional message mail.

Those Auth.js lookup tables do not use row-level security, so the magic-link callback can find a user by email before a session exists. Birth date, phone, contact preferences, and the active community live on `UserProfile`, which uses forced user-scoped row-level security. The first successful sign-in creates that profile.

`src/proxy.ts` checks for the Auth.js session cookie and sends unsigned visitors away from `/app`. The app layout calls `auth()` and redirects to `/sign-in` when the session is missing. Each `/api/bff` handler calls `auth()` again. Missing `AUTH_SECRET` still lets public pages render, and `/app` shows the setup card.

The active community is `UserProfile.activeTenantId`, and only after a membership row exists for that user and tenant. A community id in a body, query, or header is never trusted on its own. Switching community writes the profile column only when that membership exists. A signed-in person with no community can still edit their profile, apply to published projects, and create a community.

Community invites are rows in this app: email, tenant, role, token hash, and expiry. Resend sends the link. Accepting requires a session whose email matches the invite. Membership is created on accept.

## API key

Send either header:

```text
X-Api-Key: wak_...
Authorization: Bearer wak_...
```

`readCredential` accepts only tokens that start with `wak_`. The hash is looked up under the `api-key` scope. The actor has a tenant id and a null user id.

## What the backend-for-frontend accepts

`/api/bff` uses the session cookie only. Sending an API key there does not authenticate the request.
