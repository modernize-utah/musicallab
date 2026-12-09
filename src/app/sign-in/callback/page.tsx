import { EmbeddedCallback } from "@/components/auth/embedded-callback";

export const instant = false;

export default function SignInCallbackPage() {
  return (
    <main id="main" className="flex flex-1 items-center justify-center p-6">
      <h1 className="sr-only">Signing in</h1>
      <EmbeddedCallback />
    </main>
  );
}
