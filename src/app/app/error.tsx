"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PageContainer, PageHeader } from "@/components/common/page";
import { Button } from "@/components/ui/button";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const retryRef = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    console.error(error);
    document.title = "Something went wrong · Musical Lab";
    retryRef.current?.focus();
  }, [error]);

  return (
    <PageContainer size="narrow">
      <PageHeader title="Something went wrong" description="This page could not load. Try again, or go back to the overview." />
      <div role="alert" className="flex flex-wrap gap-2">
        <Button
          ref={retryRef}
          type="button"
          disabled={pending}
          onClick={() => {
            setPending(true);
            retry();
          }}
        >
          {pending ? "Trying again" : "Try again"}
        </Button>
        <Button variant="outline" asChild>
          <Link href="/app">Go to overview</Link>
        </Button>
      </div>
    </PageContainer>
  );
}
