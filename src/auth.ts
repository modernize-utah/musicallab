import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth, { type Session } from "next-auth";
import type { Provider } from "next-auth/providers";
import { muAuth, muAuthConfigured } from "@/server/auth/mu-auth";
import { getPrisma, hasDatabase } from "@/server/db/client";
import { platformRepository } from "@/server/db/platform-repository";
import { profileRepository } from "@/server/db/product-repository";
import { createPlatformService } from "@/server/platform/platform-service";

export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const providers: Provider[] = [];
  if (muAuthConfigured()) {
    providers.push(muAuth());
  }
  const base = {
    secret: process.env.AUTH_SECRET,
    trustHost: true,
    useSecureCookies: process.env.NODE_ENV === "production",
    session: { strategy: "database" as const },
    pages: {
      signIn: "/sign-in",
    },
    providers,
    callbacks: {
      session({ session, user }: { session: Session; user: { id: string } }) {
        session.user.id = user.id;
        return session;
      },
      authorized() {
        return true;
      },
    },
  };
  if (!hasDatabase()) {
    return base;
  }
  return {
    ...base,
    adapter: PrismaAdapter(getPrisma() as never),
    events: {
      async signIn({ user }: { user: { id?: string; name?: string | null } }) {
        if (!user.id) {
          return;
        }
        const profiles = profileRepository();
        const existing = await profiles.get(user.id);
        if (!existing) {
          await profiles.save({
            userId: user.id,
            displayName: user.name ?? "",
            birthDate: null,
            phone: "",
            emailOptIn: false,
            smsOptIn: false,
            activeTenantId: null,
          });
        }
        await createPlatformService(platformRepository()).ensureMember({
          userId: user.id,
          tenantId: null,
          email: null,
          method: "session",
        });
      },
    },
  };
});
