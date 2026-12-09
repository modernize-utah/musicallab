import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { PublicHeader } from "@/components/layout/public-header";
import { CampaignPledge } from "@/components/views/campaign-pledge";
import { CHECKOUT_STATEMENT, FUNDRAISER_STATEMENT } from "@/lib/campaign";
import { formatCents } from "@/lib/plan";
import { hasDatabase } from "@/server/db/client";
import { getCampaignService } from "@/server/composition";

export const instant = false;

export default function PublicCampaignPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p>Loading campaign…</p>}>
      <Campaign params={params} />
    </Suspense>
  );
}

async function Campaign({ params }: { params: Promise<{ slug: string }> }) {
  await io();
  const { slug } = await params;
  if (!hasDatabase()) {
    notFound();
  }
  const campaign = await getCampaignService().getPublic(slug);
  if (!campaign) {
    notFound();
  }
  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">{campaign.title}</h1>
        <p>{FUNDRAISER_STATEMENT}</p>
        <p>{CHECKOUT_STATEMENT}</p>
        <p>{campaign.story}</p>
        <p>Goal {formatCents(campaign.goalCents)}</p>
        <p>Raised {formatCents(campaign.paidCents)}</p>
        <CampaignPledge slug={slug} packages={campaign.packages} />
      </main>
    </>
  );
}
