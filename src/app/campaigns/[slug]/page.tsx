import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { CampaignProgress } from "@/components/campaign/campaign-progress";
import { PublicHeader } from "@/components/layout/public-header";
import { CampaignPledge } from "@/components/views/campaign-pledge";
import { PageHeader, PublicPage } from "@/components/common/page";
import { LoadingState } from "@/components/common/states";
import { CHECKOUT_STATEMENT, FUNDRAISER_STATEMENT } from "@/lib/campaign";
import { hasDatabase } from "@/server/db/client";
import { getCampaignService } from "@/server/composition";

export const instant = false;

export default function PublicCampaignPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingState label="Loading campaign…" />
        </div>
      }
    >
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
      <PublicPage>
        <PageHeader title={campaign.title} description={FUNDRAISER_STATEMENT} />
        <p className="text-sm text-muted-foreground">{CHECKOUT_STATEMENT}</p>
        <CampaignProgress goalCents={campaign.goalCents} paidCents={campaign.paidCents} />
        {campaign.story ? <p className="text-base leading-7">{campaign.story}</p> : null}
        <section className="flex flex-col gap-3" aria-labelledby="pledge-heading">
          <h2 id="pledge-heading" className="text-lg font-semibold tracking-tight">
            Choose a pledge
          </h2>
          <CampaignPledge slug={slug} packages={campaign.packages} />
        </section>
      </PublicPage>
    </>
  );
}
