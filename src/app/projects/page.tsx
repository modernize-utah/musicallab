import Link from "next/link";
import { PublicHeader } from "@/components/layout/public-header";
import { hasDatabase } from "@/server/db/client";
import { getProjectService } from "@/server/composition";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const instant = false;

export default async function ProjectsPage() {
  const projects = hasDatabase() ? await getProjectService().listPublic() : [];
  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-10 md:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
        {projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">No published projects yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {projects.map((project) => (
              <Card key={project.id}>
                <CardHeader>
                  <CardTitle>
                    <Link href={`/projects/${project.slug}`}>{project.title}</Link>
                  </CardTitle>
                  <CardDescription>{project.summary || "Open the project to see the needs."}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
