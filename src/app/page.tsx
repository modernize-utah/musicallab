import { Suspense } from "react";
import Link from "next/link";
import { SignInForm } from "@/components/auth/sign-in-form";
import { PublicHeader } from "@/components/layout/public-header";
import { TenantBrandStyle } from "@/components/tenant-brand";
import { Button } from "@/components/ui/button";

const personas = [
  {
    title: "Creator",
    body: "Develop an original musical. After Musical Lab sponsors the pitch, you become the project owner.",
  },
  {
    title: "Producer",
    body: "A school or company accepts terms and receives a frozen copy of one project version.",
  },
];

export default function HomePage() {
  return (
    <>
      <Suspense fallback={null}>
        <TenantBrandStyle />
      </Suspense>
      <PublicHeader />
      <main id="main" className="flex flex-1 flex-col">
        <section className="relative overflow-hidden border-b border-border">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_oklch(0.92_0.03_245)_0%,_transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top,_oklch(0.28_0.04_245)_0%,_transparent_55%)]"
          />
          <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-16 md:px-6 md:py-24">
            <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance md:text-6xl">Musical Lab</h1>
            <p className="max-w-xl text-base leading-7 text-muted-foreground md:text-lg">
              A nonprofit subsidiary of{" "}
              <a className="underline underline-offset-4 hover:text-foreground" href="https://modernizeutah.org">
                Modernize Utah
              </a>
              . Pitch original musicals, or license a show for your school or company.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <SignInForm variant="default" />
              <Button variant="outline" asChild>
                <Link href="/catalog">Browse catalog</Link>
              </Button>
            </div>
          </div>
        </section>
        <section className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-12 sm:grid-cols-2 md:px-6 md:py-16" aria-labelledby="personas-heading">
          <h2 id="personas-heading" className="sr-only">
            Who Musical Lab is for
          </h2>
          {personas.map((persona) => (
            <div key={persona.title} className="flex flex-col gap-2">
              <h2 className="text-xl font-semibold tracking-tight">{persona.title}</h2>
              <p className="text-sm leading-6 text-muted-foreground">{persona.body}</p>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
