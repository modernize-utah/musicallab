import { TermsDesk } from "@/components/views/terms-desk";

export const instant = false;

export default async function TermsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TermsDesk projectId={id} />;
}
