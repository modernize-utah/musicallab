import { CampaignEditor } from "@/components/views/campaign-editor";

export const instant = false;
export const metadata = { title: "Campaign" };

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CampaignEditor projectId={id} />;
}
