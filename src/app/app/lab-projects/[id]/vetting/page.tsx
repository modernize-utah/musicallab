import { VettingDesk } from "@/components/views/vetting-desk";

export const instant = false;
export const metadata = { title: "Vetting" };

export default async function VettingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <VettingDesk projectId={id} />;
}
