import { Suspense } from "react";
import { SignInForm } from "@/components/auth/sign-in-form";
import { PublicHeader } from "@/components/layout/public-header";
import { TenantBrandStyle } from "@/components/tenant-brand";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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
      <main id="main" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-4 py-12 md:px-6 md:py-16">
        <section className="flex flex-col gap-4">
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance md:text-5xl">Musical Lab</h1>
          <p className="max-w-2xl text-base leading-7 text-muted-foreground">
            Musical Lab is a nonprofit subsidiary of{" "}
            <a className="underline underline-offset-4" href="https://modernizeutah.org">
              Modernize Utah
            </a>
            .
          </p>
          <div>
            <SignInForm variant="outline" />
          </div>
        </section>
        <section className="grid gap-4 sm:grid-cols-2" aria-labelledby="personas-heading">
          <h2 id="personas-heading" className="sr-only">
            Who Musical Lab is for
          </h2>
          {personas.map((persona) => (
            <Card key={persona.title}>
              <CardHeader>
                <CardTitle>
                  <h2>{persona.title}</h2>
                </CardTitle>
                <CardDescription>{persona.body}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </section>
      </main>
    </>
  );
}
