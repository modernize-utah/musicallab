import { DocumentTitle } from "@/components/common/document-title";
import { PageContainer, PageHeader } from "@/components/common/page";
import { Button } from "@/components/ui/button";
import { FocusLink } from "@/components/common/focus-link";

export const metadata = { title: "Not found" };

export default function AppNotFound() {
  return (
    <PageContainer size="narrow">
      <DocumentTitle title="Not found" />
      <PageHeader title="Not found" description="This page does not exist, or you do not have access to it." />
      <Button variant="outline" className="w-fit" asChild>
        <FocusLink href="/app">Go to overview</FocusLink>
      </Button>
    </PageContainer>
  );
}
