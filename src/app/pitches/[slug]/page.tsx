import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { auth } from "@/auth";
import { PublicHeader } from "@/components/layout/public-header";
import { StatusBadge } from "@/components/common/status-badge";
import { PitchRating } from "@/components/views/pitch-rating";
import { hasDatabase } from "@/server/db/client";
import { getLabProjectService, getPitchService, getRatingService } from "@/server/composition";
import { httpUrl } from "@/lib/http-url";
import { materialAccessName } from "@/lib/pitch-materials";
import { materialLabels } from "@/lib/pitch-kinds";
import type { RatingRole, RatingSummary } from "@/lib/pitch-rating";
import type { PublicPitch } from "@/server/pitches/pitch-service";
import { pageType } from "@/lib/design-tokens";
import { LoadingState } from "@/components/common/states";

export const instant = false;

export default function PublicPitchPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PitchFallback />}>
      <Pitch params={params} />
    </Suspense>
  );
}

async function Pitch({ params }: { params: Promise<{ slug: string }> }) {
  await io();
  const { slug } = await params;
  if (!hasDatabase()) {
    notFound();
  }
  const pitch = await getPitchService().getPublic(slug);
  if (!pitch) {
    notFound();
  }
  const session = await auth();
  const presentation = await getRatingService().presentation(slug, session?.user?.id ?? null);
  const sponsored = await getLabProjectService().isPubliclySponsored(slug);
  return (
    <>
      <PublicHeader />
      <PitchArticle pitch={pitch} slug={slug} presentation={presentation} sponsored={sponsored} />
    </>
  );
}

function PitchArticle({
  pitch,
  slug,
  presentation,
  sponsored,
}: {
  pitch: PublicPitch;
  slug: string;
  presentation: { pitchId: string; role: RatingRole; summary: RatingSummary } | null;
  sponsored: boolean;
}) {
  const texts = [
    ["Premise", pitch.premise],
    ["Outline", pitch.outline],
    ["Storyline", pitch.storyline],
  ].filter((entry) => entry[1].trim());

  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 md:px-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {sponsored ? <StatusBadge tone="success">Sponsored by Musical Lab</StatusBadge> : null}
        </div>
        <h1 className={pageType.title}>{pitch.title}</h1>
        {pitch.authorName ? <p className={pageType.helper}>By {pitch.authorName}</p> : null}
        {sponsored ? <p className="sr-only">Sponsored by Musical Lab</p> : null}
      </header>
      {texts.map(([label, value]) => (
        <section key={label} className="flex flex-col gap-2">
          <h2 className={pageType.section}>{label}</h2>
          <p className="whitespace-pre-wrap text-base leading-7 text-foreground/90">{value}</p>
        </section>
      ))}
      {pitch.materials.length > 0 ? (
        <section className="flex flex-col gap-4" aria-labelledby="materials-heading">
          <h2 id="materials-heading" className={pageType.section}>
            Materials
          </h2>
          <ul className="flex flex-col gap-4">
            {pitch.materials.map((material) => {
              const name = materialAccessName(material, pitch.materials);
              const link = material.kind === "link" ? httpUrl(material.url) : null;
              const file = material.kind === "file" || material.kind === "artwork";
              return (
                <li key={material.id} className="flex flex-col gap-1 border-l-2 border-border pl-4">
                  <p className="text-sm font-medium">
                    {materialLabels[material.kind]}
                    {material.title ? `: ${material.title}` : ""}
                  </p>
                  {material.body.trim() ? (
                    <p className="whitespace-pre-wrap text-base leading-7 text-foreground/90">{material.body}</p>
                  ) : null}
                  {link ? (
                    <a className="text-sm underline underline-offset-4" href={link}>
                      Open {name}
                    </a>
                  ) : null}
                  {material.kind === "link" && !link ? (
                    <p className="text-sm text-muted-foreground">This link is unavailable.</p>
                  ) : null}
                  {file && material.hasFile ? (
                    <a className="text-sm underline underline-offset-4" href={`/api/pitches/${slug}/materials/${material.id}`}>
                      Download {name}
                    </a>
                  ) : null}
                  {file && !material.hasFile ? (
                    <p className="text-sm text-muted-foreground">This file is unavailable.</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {presentation ? (
        <PitchRating pitchId={presentation.pitchId} role={presentation.role} summary={presentation.summary} slug={slug} />
      ) : null}
    </main>
  );
}

function PitchFallback() {
  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto w-full max-w-3xl px-4 py-10 md:px-6">
        <LoadingState label="Loading pitch…" />
      </main>
    </>
  );
}
