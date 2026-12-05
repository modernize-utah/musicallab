# Authentication

People sign in with Auth.js through Modernize Utah (`https://mu-auth.org`). Machines call the API or MCP with a `wak_` API key. Resend still sends community invites, guardian notices, and optional message mail.

## People

Each Sign in control sends the browser to `https://mu-auth.org/oauth/authorize` when `MU_AUTH_CLIENT_ID` and `MU_AUTH_CLIENT_SECRET` are set. Opening `/sign-in` starts the same redirect. The flow is the authorization code with PKCE S256. The callback is `{origin}/api/auth/callback/mu-auth`, and that exact URL has to be saved on the Modernize Utah account. The client secret is sent as `client_secret_post`. Auth.js reads the person from `GET /oauth/userinfo` because the access token is signed with a secret this app does not hold. The token response also includes an HS256 ID token, which is dropped before Auth.js accepts the response so it is not checked as an RS256 token. Resend is not a sign-in method. It still sends community invites, guardian notices, and optional message mail.

Auth.js owns `User`, `Account`, `Session`, and `VerificationToken`. Sessions are stored in the database. `AUTH_SECRET` signs the session cookie. `AUTH_URL` fixes the callback origin so it matches the saved redirect.

Those Auth.js lookup tables do not use row-level security, so the sign-in callback can find a user by email before a session exists. Birth date, phone, contact preferences, and the active community live on `UserProfile`, which uses forced user-scoped row-level security. The first successful sign-in creates that profile.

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
