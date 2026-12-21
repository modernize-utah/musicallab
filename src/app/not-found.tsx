import type { Metadata } from "next";
import { PublicPage } from "@/components/common/page";
import { PageHeader } from "@/components/common/page";
import { Button } from "@/components/ui/button";
import { FocusLink } from "@/components/common/focus-link";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <PublicPage size="narrow">
      <PageHeader title="Not found" description="This page does not exist." />
      <Button variant="outline" className="w-fit" asChild>
        <FocusLink href="/">Back to home</FocusLink>
      </Button>
    </PublicPage>
  );
}
