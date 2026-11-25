import { Suspense } from "react";
import Link from "next/link";
import { PublicHeader } from "@/components/layout/public-header";
import { TenantBrandStyle } from "@/components/tenant-brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const steps = [
  { title: "Publish a project", body: "A community drafts a musical, then lists it or shares an unlisted link." },
  { title: "Ask for a cast", body: "Each need records vocal range, age, schedule, and the evidence a volunteer should bring." },
  { title: "Choose the company", body: "Staff accept proposals after a guardian approves anyone under 18." },
];

export default function HomePage() {
  return (
    <>
      <Suspense fallback={null}>
        <TenantBrandStyle />
      </Suspense>
      <PublicHeader />
      <main id="main" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-4 py-12 md:px-6 md:py-16">
        <section className="flex flex-col gap-4">
          <Badge variant="secondary">Communities · Musicals · Volunteers</Badge>
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance md:text-5xl">
            Beta test a musical with your community
          </h1>
          <p className="max-w-2xl text-base leading-7 text-muted-foreground">
            Publish a show, describe the roles you need filled, and let singers apply with recordings,
            files, or a recommendation from the creative team.
          </p>
          <div className="flex gap-2">
            <Button asChild>
              <Link href="/projects">Browse projects</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/sign-in">Sign in</Link>
            </Button>
          </div>
        </section>
        <section className="grid gap-4 sm:grid-cols-3" aria-labelledby="steps-heading">
          <h2 id="steps-heading" className="sr-only">
            How it works
          </h2>
          {steps.map((step) => (
            <Card key={step.title}>
              <CardHeader>
                <CardTitle>{step.title}</CardTitle>
                <CardDescription>{step.body}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </section>
      </main>
    </>
  );
}
