import { notFound } from "next/navigation";
import { PublicHeader } from "@/components/layout/public-header";
import { PublicProjectView } from "@/components/pages/public-project";
import { loadPublicProject } from "@/server/projects/load-public";

export const instant = false;

export default async function ListedProjectPageRoute({
  params,
}: {
  params: Promise<{ slug: string; pageSlug: string }>;
}) {
  const { slug, pageSlug } = await params;
  const loaded = await loadPublicProject({ slug });
  const page = loaded?.pages.find((item) => item.slug === pageSlug);
  if (!loaded || !page) {
    notFound();
  }
  return (
    <>
      <PublicHeader />
      <PublicProjectView {...loaded} activePage={page} />
    </>
  );
}
