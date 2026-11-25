import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { PublicHeader } from "@/components/layout/public-header";
import { PublicProjectView } from "@/components/pages/public-project";
import { loadPublicProject } from "@/server/projects/load-public";

export const instant = false;

export default function UnlistedProjectChildPage({
  params,
}: {
  params: Promise<{ token: string; pageSlug: string }>;
}) {
  return (
    <Suspense fallback={<ProjectFallback />}>
      <UnlistedPage params={params} />
    </Suspense>
  );
}

async function UnlistedPage({ params }: { params: Promise<{ token: string; pageSlug: string }> }) {
  await io();
  const { token, pageSlug } = await params;
  const loaded = await loadPublicProject({ token });
  const page = loaded?.pages.find((item) => item.slug === pageSlug);
  if (!loaded || !page) {
    notFound();
  }
  return (
    <>
      <PublicHeader />
      <PublicProjectView {...loaded} token={token} activePage={page} />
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
