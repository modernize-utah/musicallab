import { SignInPanel } from "@/components/auth/sign-in-panel";

export const instant = false;

export default function SignInPage() {
  return (
    <main id="main" className="flex flex-1 items-center justify-center p-6">
      <SignInPanel />
    </main>
  );
}
