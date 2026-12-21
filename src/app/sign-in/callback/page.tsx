import type { Metadata } from "next";
import { EmbeddedCallback } from "@/components/auth/embedded-callback";
import { PublicPage } from "@/components/common/page";
import { PageHeader } from "@/components/common/page";

export const instant = false;
export const metadata: Metadata = { title: "Signing in" };

export default function SignInCallbackPage() {
  return (
    <PublicPage size="narrow">
      <PageHeader title="Signing in" description="Finishing Modernize Utah sign-in." />
      <EmbeddedCallback />
    </PublicPage>
  );
}
