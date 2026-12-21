import type { Metadata } from "next";
import Link from "next/link";
import { EmbeddedSignIn } from "@/components/auth/embedded-sign-in";
import { SignInPanel } from "@/components/auth/sign-in-panel";
import { PublicPage } from "@/components/common/page";
import { PageHeader } from "@/components/common/page";
import { muAuthConfigured, signInRedirectPath } from "@/server/auth/mu-auth";

export const instant = false;

export function generateMetadata(): Metadata {
  return { title: muAuthConfigured() ? "Sign in" : "Sign-in is not configured" };
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  if (!muAuthConfigured()) {
    return (
      <main id="main" className="flex flex-1 items-center justify-center p-6">
        <SignInPanel />
      </main>
    );
  }

  const { callbackUrl } = await searchParams;
  return (
    <PublicPage size="narrow">
      <p>
        <Link href="/" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          Back to home
        </Link>
      </p>
      <PageHeader
        title="Sign in"
        description="Use your Modernize Utah account. New and returning accounts use the same sign-in."
      />
      <noscript>
        <p>Turn on JavaScript to sign in with Modernize Utah, or return home and try again later.</p>
      </noscript>
      <EmbeddedSignIn clientId={process.env.MU_AUTH_CLIENT_ID ?? ""} redirectTo={signInRedirectPath(callbackUrl)} />
    </PublicPage>
  );
}
