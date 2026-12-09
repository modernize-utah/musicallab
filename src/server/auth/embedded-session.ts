import { randomBytes } from "node:crypto";
import { muAuthIssuer, muAuthProviderId } from "@/server/auth/mu-auth";
import { provisionSignedInPerson } from "@/server/auth/provision-person";
import { getPrisma } from "@/server/db/client";

const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;

export class EmbedSignInError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

type TokenSet = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
};

type Person = {
  sub: string;
  email: string | null;
  name: string | null;
};

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function prismaCode(error: unknown, code: string) {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

export async function completeEmbeddedSignIn(input: { code: string; verifier: string; redirectUri: string }) {
  if (!/^mucode_[A-Za-z0-9_-]{8,200}$/.test(input.code)) {
    throw new EmbedSignInError("Sign-in could not be completed.");
  }
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(input.verifier)) {
    throw new EmbedSignInError("Sign-in could not be completed.");
  }
  const clientId = process.env.MU_AUTH_CLIENT_ID;
  const clientSecret = process.env.MU_AUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new EmbedSignInError("Sign-in is not configured.", 500);
  }

  const tokens = await exchangeCode({
    code: input.code,
    verifier: input.verifier,
    redirectUri: input.redirectUri,
    clientId,
    clientSecret,
  });
  const person = await readPerson(tokens.access_token);
  const user = await savePerson(person, tokens);
  await provisionSignedInPerson(user);

  const sessionToken = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + sessionLifetimeMs);
  await getPrisma().session.create({
    data: { sessionToken, userId: user.id, expires },
  });
  return { sessionToken, expires };
}

async function exchangeCode(input: {
  code: string;
  verifier: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
}): Promise<TokenSet> {
  const response = await fetch(new URL("/oauth/token", muAuthIssuer), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: input.code,
      redirect_uri: input.redirectUri,
      client_id: input.clientId,
      client_secret: input.clientSecret,
      code_verifier: input.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  const accessToken = text(body?.access_token);
  if (!response.ok || !accessToken) {
    throw new EmbedSignInError("Sign-in could not be completed.", response.status === 401 ? 401 : 400);
  }
  return {
    access_token: accessToken,
    refresh_token: text(body?.refresh_token) ?? undefined,
    expires_in: typeof body?.expires_in === "number" ? body.expires_in : undefined,
    token_type: text(body?.token_type) ?? undefined,
    scope: text(body?.scope) ?? undefined,
  };
}

async function readPerson(accessToken: string): Promise<Person> {
  const response = await fetch(new URL("/oauth/userinfo", muAuthIssuer), {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  const sub = text(body?.sub);
  if (!response.ok || !sub) {
    throw new EmbedSignInError("Sign-in could not be completed.", 401);
  }
  return { sub, email: text(body?.email), name: text(body?.name) };
}

async function savePerson(person: Person, tokens: TokenSet) {
  const prisma = getPrisma();
  const account = await prisma.account.findUnique({
    where: { provider_providerAccountId: { provider: muAuthProviderId, providerAccountId: person.sub } },
  });
  const tokenData = {
    access_token: tokens.access_token,
    expires_at: tokens.expires_in ? Math.floor(Date.now() / 1000) + tokens.expires_in : null,
    token_type: tokens.token_type ?? "Bearer",
    scope: tokens.scope ?? "openid profile email",
    ...(tokens.refresh_token ? { refresh_token: tokens.refresh_token } : {}),
  };

  if (account) {
    const user = await prisma.user
      .update({
        where: { id: account.userId },
        data: {
          ...(person.name ? { name: person.name } : {}),
          ...(person.email ? { email: person.email, emailVerified: new Date() } : {}),
        },
      })
      .catch(async (error: unknown) => {
        if (!prismaCode(error, "P2002")) throw error;
        if (person.name) {
          return prisma.user.update({ where: { id: account.userId }, data: { name: person.name } });
        }
        const current = await prisma.user.findUnique({ where: { id: account.userId } });
        if (!current) throw error;
        return current;
      });
    await prisma.account.update({ where: { id: account.id }, data: tokenData });
    return user;
  }

  const existing = person.email ? await prisma.user.findUnique({ where: { email: person.email } }) : null;
  const user =
    existing ??
    (await prisma.user.create({
      data: {
        name: person.name,
        email: person.email,
        emailVerified: person.email ? new Date() : null,
      },
    }));
  if (existing && person.name && existing.name !== person.name) {
    await prisma.user.update({ where: { id: existing.id }, data: { name: person.name } });
  }
  await prisma.account.create({
    data: {
      userId: user.id,
      type: "oauth",
      provider: muAuthProviderId,
      providerAccountId: person.sub,
      ...tokenData,
    },
  });
  return user;
}
