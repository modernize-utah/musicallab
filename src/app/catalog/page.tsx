import { Suspense } from "react";
import { io } from "next/cache";
import { CatalogList } from "@/components/catalog/catalog-list";
import { PublicHeader } from "@/components/layout/public-header";
import { PageHeader, PublicPage } from "@/components/common/page";
import { LoadingState } from "@/components/common/states";
import { hasDatabase } from "@/server/db/client";
import { getCatalogService } from "@/server/composition";

export const instant = false;

export default function CatalogPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingState label="Loading catalog…" />
        </div>
      }
    >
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
      <PublicPage>
        <PageHeader title="Catalog" description="Browse Beta and Final shows available to license." />
        <CatalogList shows={shows} />
      </PublicPage>
    </>
  );
}
