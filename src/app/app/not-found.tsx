import Link from "next/link";
import { PageContainer, PageHeader } from "@/components/common/page";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Not found" };

export default function AppNotFound() {
  return (
    <PageContainer size="narrow">
      <PageHeader title="Not found" description="This page does not exist, or you do not have access to it." />
      <Button variant="outline" className="w-fit" asChild>
        <Link href="/app">Go to overview</Link>
      </Button>
    </PageContainer>
  );
}
