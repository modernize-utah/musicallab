import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/common/page";
import { PageHeader } from "@/components/common/page";
import { Button } from "@/components/ui/button";

export const instant = false;
export const metadata: Metadata = { title: "Check your email" };

export default function MagicLinkSentPage() {
  return (
    <PublicPage size="narrow">
      <PageHeader
        title="Check your email"
        description="If a message asked you to finish signing in, open that link. Musical Lab sign-in otherwise continues at Modernize Utah."
      />
      <Button variant="outline" className="w-fit" asChild>
        <Link href="/sign-in">Back to sign in</Link>
      </Button>
    </PublicPage>
  );
}
