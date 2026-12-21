import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { auth } from "@/auth";
import { PublicHeader } from "@/components/layout/public-header";
import { AcceptTerms } from "@/components/views/accept-terms";
import { PageHeader, PublicPage } from "@/components/common/page";
import { LoadingState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { catalogLabel, catalogTone } from "@/lib/lab-project";
import { formatCents } from "@/lib/plan";
import { hasDatabase } from "@/server/db/client";
import { getCatalogService } from "@/server/composition";

export const instant = false;

export default function CatalogShowPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingState label="Loading show…" />
        </div>
      }
    >
      <Show params={params} />
    </Suspense>
  );
}

async function Show({ params }: { params: Promise<{ slug: string }> }) {
  await io();
  const { slug } = await params;
  if (!hasDatabase()) notFound();
  const show = await getCatalogService().getCatalog(slug);
  if (!show) notFound();
  const session = await auth();
  const signedIn = Boolean(session?.user);
  const price = show.licensePriceCents === 0 ? "License free" : `License ${formatCents(show.licensePriceCents)}`;
  return (
    <>
      <PublicHeader />
      <PublicPage>
        <PageHeader
          title={show.title}
          description={show.premise || undefined}
          back={{ href: "/catalog", label: "Catalog" }}
          actions={<StatusBadge tone={catalogTone(show.catalogStatus)}>{catalogLabel(show.catalogStatus)}</StatusBadge>}
        />
        <div className="flex flex-col gap-2 text-sm">
          <p className="font-medium">{price}</p>
          {show.restrictions ? <p className="text-muted-foreground">{show.restrictions}</p> : null}
        </div>
        <section className="flex flex-col gap-3 border-t border-border pt-6" aria-labelledby="license-heading">
          <h2 id="license-heading" className="text-lg font-semibold tracking-tight">
            Accept the terms
          </h2>
          <p className="text-sm text-muted-foreground">
            Accepting these terms licenses this {show.kind} version to the company you name. The restrictions above are part of that commitment.
          </p>
          {signedIn ? (
            <AcceptTerms slug={slug} />
          ) : (
            <p className="text-sm">
              <Link className="underline underline-offset-4" href={`/sign-in?callbackUrl=${encodeURIComponent(`/catalog/${slug}`)}`}>
                Sign in to accept these terms
              </Link>
            </p>
          )}
        </section>
      </PublicPage>
    </>
  );
}
