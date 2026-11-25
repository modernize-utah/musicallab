import { notFound } from "next/navigation";
import { PublicHeader } from "@/components/layout/public-header";
import { PublicProjectView } from "@/components/pages/public-project";
import { loadPublicProject } from "@/server/projects/load-public";

export const instant = false;

export default async function ListedProjectPage({ params }: { params: Promise<{ slug: string }> }) {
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
