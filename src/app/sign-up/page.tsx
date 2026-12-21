import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/common/page";
import { PageHeader } from "@/components/common/page";
import { Button } from "@/components/ui/button";

export const instant = false;
export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <PublicPage size="narrow">
      <PageHeader
        title="Create an account"
        description="Modernize Utah handles new and returning accounts. Use Sign in to continue."
      />
      <Button className="w-fit" asChild>
        <Link href="/sign-in">Sign in</Link>
      </Button>
    </PublicPage>
  );
}
