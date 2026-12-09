import { EmbeddedSignIn } from "@/components/auth/embedded-sign-in";
import { SignInPanel } from "@/components/auth/sign-in-panel";
import { muAuthConfigured, signInRedirectPath } from "@/server/auth/mu-auth";

export const instant = false;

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
    <main id="main" className="flex flex-1 items-center justify-center p-6">
      <h1 className="sr-only">Sign in</h1>
      <EmbeddedSignIn clientId={process.env.MU_AUTH_CLIENT_ID ?? ""} redirectTo={signInRedirectPath(callbackUrl)} />
    </main>
  );
}
