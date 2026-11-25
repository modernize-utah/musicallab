import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { PublicHeader } from "@/components/layout/public-header";
import { PublicProjectView } from "@/components/pages/public-project";
import { loadPublicProject } from "@/server/projects/load-public";

export const instant = false;

export default function ListedProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<ProjectFallback />}>
      <ListedProject params={params} />
    </Suspense>
  );
}

async function ListedProject({ params }: { params: Promise<{ slug: string }> }) {
  await io();
  const { slug } = await params;
  const loaded = await loadPublicProject({ slug });
  if (!loaded) {
    notFound();
  }
  return (
    <>
      <PublicHeader />
      <PublicProjectView {...loaded} />
    </>
  );
}

function ProjectFallback() {
  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto w-full max-w-3xl px-4 py-10 md:px-6">
        <p className="text-sm text-muted-foreground">Loading project…</p>
      </main>
    </>
  );
}
