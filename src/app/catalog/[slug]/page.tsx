import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { PublicHeader } from "@/components/layout/public-header";
import { AcceptTerms } from "@/components/views/accept-terms";
import { catalogLabel } from "@/lib/lab-project";
import { formatCents } from "@/lib/plan";
import { hasDatabase } from "@/server/db/client";
import { getCatalogService } from "@/server/composition";

export const instant = false;

export default function CatalogShowPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p>Loading show…</p>}>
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
  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-8">
        <h1 className="text-3xl font-semibold">{show.title}</h1>
        <p>{catalogLabel(show.catalogStatus)}</p>
        {show.premise ? <p>{show.premise}</p> : null}
        <p>License {formatCents(show.licensePriceCents)}</p>
        <p>{show.restrictions}</p>
        <p>The next step is to request a license.</p>
        <AcceptTerms slug={slug} />
      </main>
    </>
  );
}
