import { hasDatabase } from "@/server/db/client";
import { getCastingService, getContentService, getProjectService } from "@/server/composition";

export async function loadPublicProject(access: { slug: string } | { token: string }) {
  if (!hasDatabase()) {
    return null;
  }
  const project =
    "slug" in access
      ? await getProjectService().getPublicBySlug(access.slug)
      : await getProjectService().getPublicByToken(access.token);
  if (!project) {
    return null;
  }
  const scope = "slug" in access ? ("listed" as const) : { token: access.token };
  const [content, needs] = await Promise.all([
    getContentService().publicContent(project.id, scope),
    getCastingService().publicNeeds(project.id, scope),
  ]);
  return { project, ...content, needs };
}
