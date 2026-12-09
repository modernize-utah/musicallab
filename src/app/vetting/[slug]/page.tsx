import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { auth } from "@/auth";
import { PublicHeader } from "@/components/layout/public-header";
import { VettingReview } from "@/components/views/vetting-review";
import { hasDatabase } from "@/server/db/client";
import { getVettingService } from "@/server/composition";

export const instant = false;

export default function PublicVettingPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p>Loading vetting…</p>}>
      <Vetting params={params} />
    </Suspense>
  );
}

async function Vetting({ params }: { params: Promise<{ slug: string }> }) {
  await io();
  const { slug } = await params;
  if (!hasDatabase()) notFound();
  const summary = await getVettingService().publicSummary(slug);
  if (!summary) notFound();
  const session = await auth();
  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">{summary.title}</h1>
        <p>Vetting is open.</p>
        {summary.lines.map((line, index) => (
          <p key={`${index}-${line}`}>{line}</p>
        ))}
        {summary.targets.map((target) => (
          <p key={`${target.targetType}-${target.songId ?? "book"}`}>
            {target.title}: {target.count} qualifying {target.met ? "reviews" : "reviews so far"}
          </p>
        ))}
        {session?.user ? (
          <VettingReview slug={slug} targets={summary.targets} />
        ) : (
          <p>
            <Link className="underline" href={`/sign-in?callbackUrl=/vetting/${slug}`}>
              Sign in to review.
            </Link>
          </p>
        )}
      </main>
    </>
  );
}
