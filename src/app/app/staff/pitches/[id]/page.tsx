import { StaffDecisionForm } from "@/components/views/staff-decision";

export const instant = false;
export const metadata = { title: "Pitch decision" };

export default async function StaffDecisionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StaffDecisionForm pitchId={id} />;
}
