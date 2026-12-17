"use client";

import { useEffect } from "react";
import Link from "next/link";
import { PageContainer, PageHeader } from "@/components/common/page";
import { Button } from "@/components/ui/button";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PageContainer size="narrow">
      <PageHeader title="Something went wrong" description="This page could not load. Try again, or go back to the overview." />
      <div role="alert" className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => retry()}>
          Try again
        </Button>
        <Button variant="outline" asChild>
          <Link href="/app">Go to overview</Link>
        </Button>
      </div>
    </PageContainer>
  );
}
