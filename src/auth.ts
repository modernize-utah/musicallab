import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth, { type Session } from "next-auth";
import Resend from "next-auth/providers/resend";
import { getPrisma, hasDatabase } from "@/server/db/client";
import { profileRepository } from "@/server/db/product-repository";

export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const email = Resend({
    apiKey: process.env.AUTH_RESEND_KEY,
    from: process.env.EMAIL_FROM ?? "Musical beta <no-reply@example.com>",
  });
  const base = {
    secret: process.env.AUTH_SECRET,
    trustHost: true,
    session: { strategy: "database" as const },
    pages: {
      signIn: "/sign-in",
      verifyRequest: "/sign-in/sent",
    },
    providers: [email],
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
        if (existing) {
          return;
        }
        await profiles.save({
          userId: user.id,
          displayName: user.name ?? "",
          birthDate: null,
          phone: "",
          emailOptIn: false,
          smsOptIn: false,
          activeTenantId: null,
        });
      },
    },
  };
});
