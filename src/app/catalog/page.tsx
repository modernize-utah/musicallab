import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { PublicHeader } from "@/components/layout/public-header";
import { catalogLabel } from "@/lib/lab-project";
import { formatCents } from "@/lib/plan";
import { hasDatabase } from "@/server/db/client";
import { getCatalogService } from "@/server/composition";

export const instant = false;

export default function CatalogPage() {
  return (
    <Suspense fallback={<p>Loading catalog…</p>}>
      <Catalog />
    </Suspense>
  );
}

async function Catalog() {
  await io();
  const shows = hasDatabase() ? await getCatalogService().listCatalog() : [];
  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-8">
        <h1 className="text-3xl font-semibold">Catalog</h1>
        {shows.length ? (
          <ul className="grid gap-6">
            {shows.map((show) => (
              <li key={show.slug} className="grid gap-1">
                <Link className="text-xl font-semibold underline underline-offset-4" href={`/catalog/${show.slug}`}>
                  {show.title}
                </Link>
                <p>{catalogLabel(show.catalogStatus)}</p>
                {show.premise ? <p>{show.premise}</p> : null}
                <p>License {formatCents(show.licensePriceCents)}</p>
                <p>{show.restrictions}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p>No shows are listed.</p>
        )}
      </main>
    </>
  );
}
