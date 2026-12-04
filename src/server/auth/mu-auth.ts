import type { OAuthConfig } from "next-auth/providers";

export const muAuthIssuer = "https://mu-auth.org";
export const muAuthProviderId = "mu-auth";

type MuAuthProfile = {
  sub: string;
  email?: string;
  name?: string;
  account_id?: string;
  authenticator?: string;
};

export function muAuthConfigured() {
  return Boolean(
    process.env.AUTH_SECRET &&
      process.env.DATABASE_URL &&
      process.env.MU_AUTH_CLIENT_ID &&
      process.env.MU_AUTH_CLIENT_SECRET,
  );
}

/**
 * Modernize Utah sign-in.
 * https://mu-auth.org/documentation
 *
 * Access tokens are HS256 and the server publishes no public key, so this is
 * an OAuth client rather than an OIDC client that would verify an ID token.
 * The person is read from GET /oauth/userinfo. PKCE S256 and state are
 * required. The confidential client authenticates with client_secret_post.
 * The callback path is /api/auth/callback/mu-auth.
 */
export function muAuth(): OAuthConfig<MuAuthProfile> {
  return {
    id: muAuthProviderId,
    name: "Modernize Utah",
    type: "oauth",
    issuer: muAuthIssuer,
    clientId: process.env.MU_AUTH_CLIENT_ID,
    clientSecret: process.env.MU_AUTH_CLIENT_SECRET,
    checks: ["pkce", "state"],
    authorization: {
      url: `${muAuthIssuer}/oauth/authorize`,
      params: { scope: "openid profile email" },
    },
    token: `${muAuthIssuer}/oauth/token`,
    userinfo: `${muAuthIssuer}/oauth/userinfo`,
    client: {
      token_endpoint_auth_method: "client_secret_post",
    },
    profile(profile) {
      return {
        id: profile.sub,
        name: profile.name ?? null,
        email: profile.email ?? null,
        emailVerified: profile.email ? new Date() : null,
      };
    },
  };
}
