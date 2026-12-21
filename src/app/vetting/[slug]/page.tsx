import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { auth } from "@/auth";
import { PublicHeader } from "@/components/layout/public-header";
import { VettingReview } from "@/components/views/vetting-review";
import { hasDatabase } from "@/server/db/client";
import { getVettingService } from "@/server/composition";
import { PublicPage } from "@/components/common/page";
import { LoadingState } from "@/components/common/states";

export const instant = false;

export default function PublicVettingPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingState label="Loading vetting…" />
        </div>
      }
    >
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
      <PublicPage>
        <h1 className="text-2xl font-semibold tracking-tight">{summary.title}</h1>
        <p>Vetting is open.</p>
        <p>This review asks whether the demo is ready for beta prep. It does not list the show or approve a license.</p>
        <ul aria-label="Review progress">
          {summary.targets.map((target) => (
            <li key={`${target.targetType}-${target.songId ?? "book"}`}>
              {target.title}: {target.count} qualifying {target.met ? "and the rule is met" : "and the rule is not met"}
            </li>
          ))}
        </ul>
        {session?.user ? (
          <p>
            <a className="underline underline-offset-4" href="#reviews">
              Go to the review
            </a>
          </p>
        ) : (
          <p>
            <Link className="underline" href={`/sign-in?callbackUrl=/vetting/${slug}`}>
              Sign in to review.
            </Link>
          </p>
        )}
        {session?.user ? (
          <section id="reviews" aria-label="Review form">
            <VettingReview slug={slug} targets={summary.targets} />
          </section>
        ) : null}
        {summary.lines.length > 0 ? (
          <section aria-label="Script">
            <h2 className="text-lg font-medium">Script</h2>
            {summary.lines.map((line, index) => (
              <p key={`${index}-${line}`}>{line}</p>
            ))}
          </section>
        ) : null}
      </PublicPage>
    </>
  );
}
