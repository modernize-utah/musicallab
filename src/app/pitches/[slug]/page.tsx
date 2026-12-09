import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { auth } from "@/auth";
import { PublicHeader } from "@/components/layout/public-header";
import { PitchRating } from "@/components/views/pitch-rating";
import { hasDatabase } from "@/server/db/client";
import { getLabProjectService, getPitchService, getRatingService } from "@/server/composition";
import { materialLabels } from "@/lib/pitch-kinds";
import type { RatingRole, RatingSummary } from "@/lib/pitch-rating";
import type { PublicPitch } from "@/server/pitches/pitch-service";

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

function httpUrl(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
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
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{pitch.title}</h1>
        {pitch.authorName ? <p className="text-sm text-muted-foreground">By {pitch.authorName}</p> : null}
        {sponsored ? <p>Sponsored by Musical Lab</p> : null}
      </header>
      {texts.map(([label, value]) => (
        <section key={label} className="space-y-2">
          <h2 className="text-base font-medium">{label}</h2>
          <p className="whitespace-pre-wrap text-sm leading-6">{value}</p>
        </section>
      ))}
      {pitch.materials.length > 0 ? (
        <section className="space-y-3" aria-labelledby="materials-heading">
          <h2 id="materials-heading" className="text-base font-medium">
            Materials
          </h2>
          <ul className="flex flex-col gap-3">
            {pitch.materials.map((material) => {
              const link = material.kind === "link" ? httpUrl(material.url) : null;
              return (
                <li key={`${material.kind}-${material.position}`} className="space-y-1">
                  <p className="text-sm font-medium">
                    {materialLabels[material.kind]}
                    {material.title ? `: ${material.title}` : ""}
                  </p>
                  {material.body.trim() ? <p className="whitespace-pre-wrap text-sm leading-6">{material.body}</p> : null}
                  {link ? (
                    <a className="text-sm underline underline-offset-4" href={link}>
                      {link}
                    </a>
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
        <p className="text-sm text-muted-foreground">Loading pitch…</p>
      </main>
    </>
  );
}
