import Link from "next/link";
import { embedSrc } from "@/lib/embeds";
import { signAssetPath } from "@/lib/asset-url";
import type { AssetRecord, EventRecord, LinkRecord, PageRecord } from "@/server/content/content-service";
import type { NeedRecord } from "@/server/casting/casting-service";
import type { PublicProject } from "@/server/projects/project-service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { renderPageHtml } from "@/components/pages/render-page";

export function PublicProjectView({
  project,
  pages,
  links,
  events,
  assets,
  needs,
  pageNeeds,
  token,
  activePage,
}: {
  project: PublicProject;
  pages: PageRecord[];
  links: LinkRecord[];
  events: EventRecord[];
  assets: AssetRecord[];
  needs: NeedRecord[];
  pageNeeds: Array<{ pageId: string; needId: string }>;
  token?: string;
  activePage?: PageRecord | null;
}) {
  const base = token ? `/p/${token}` : `/projects/${project.slug}`;
  const signedAssets = assets.map((asset) => ({ ...asset, url: signAssetPath(asset.id) ?? "" }));
  const page = activePage ?? null;
  const attached = page ? pageNeeds.filter((item) => item.pageId === page.id) : [];
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 md:px-6">
      <header className="flex flex-col gap-3">
        <Badge variant="secondary">Published project</Badge>
        <h1 className="text-4xl font-semibold tracking-tight">{page?.title ?? project.title}</h1>
        <p className="text-base leading-7 text-muted-foreground">{project.summary || "A musical beta test."}</p>
      </header>
      {pages.length > 0 ? (
        <nav aria-label="Project pages" className="flex flex-wrap gap-2">
          <Button variant={page ? "ghost" : "secondary"} asChild>
            <Link href={base}>Overview</Link>
          </Button>
          {pages.map((item) => (
            <Button key={item.id} variant={page?.id === item.id ? "secondary" : "ghost"} asChild>
              <Link href={`${base}/${item.slug}`}>{item.title}</Link>
            </Button>
          ))}
        </nav>
      ) : null}
      {page ? (
        <div
          className="prose prose-neutral max-w-none dark:prose-invert"
          dangerouslySetInnerHTML={{ __html: renderPageHtml(page.doc, { assets: signedAssets, links, needs }) }}
        />
      ) : null}
      {events.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="schedule-heading">
          <h2 id="schedule-heading" className="text-xl font-semibold">
            Schedule
          </h2>
          <ul className="flex flex-col gap-2">
            {events.map((event) => (
              <li key={event.id} className="rounded-lg border border-border p-3 text-sm">
                <p className="font-medium">{event.title}</p>
                <p className="text-muted-foreground">
                  {event.kind} · {new Date(event.startsAt).toLocaleString()} · {event.location || "Location to follow"}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="flex flex-col gap-3" aria-labelledby="needs-heading">
        <h2 id="needs-heading" className="text-xl font-semibold">
          Needs
        </h2>
        {(page ? needs.filter((need) => attached.some((item) => item.needId === need.id)) : needs).length === 0 ? (
          <p className="text-sm text-muted-foreground">No open needs on this page yet.</p>
        ) : (
          <div className="grid gap-3">
            {(page ? needs.filter((need) => attached.some((item) => item.needId === need.id)) : needs).map((need) => (
              <Card key={need.id}>
                <CardHeader>
                  <CardTitle>{need.title}</CardTitle>
                  <CardDescription>{need.description || "Volunteer for this part of the beta."}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 text-sm">
                  <ul className="text-muted-foreground">
                    {need.vocalRange ? <li>Vocal range: {need.vocalRange}</li> : null}
                    {need.gender ? <li>Gender: {need.gender}</li> : null}
                    {need.minAge != null || need.maxAge != null ? (
                      <li>
                        Age: {need.minAge ?? "any"}–{need.maxAge ?? "any"}
                      </li>
                    ) : null}
                    {need.capacity != null ? <li>Spots: {need.capacity}</li> : <li>Open ensemble</li>}
                    {need.skills ? <li>Skills: {need.skills}</li> : null}
                  </ul>
                  <Button asChild>
                    <Link href={`/app/apply/${need.id}${token ? `?token=${token}` : ""}`}>Apply</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
      {links.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="links-heading">
          <h2 id="links-heading" className="text-xl font-semibold">
            Links
          </h2>
          {links.map((link) => {
            const src = link.embeddable ? embedSrc(link.url, link.provider) : null;
            return src ? (
              <iframe key={link.id} title={link.label || link.provider} src={src} className="aspect-video w-full rounded-lg border border-border" />
            ) : (
              <a key={link.id} href={link.url} className="text-sm underline" rel="noreferrer">
                {link.label || link.url}
              </a>
            );
          })}
        </section>
      ) : null}
    </article>
  );
}
