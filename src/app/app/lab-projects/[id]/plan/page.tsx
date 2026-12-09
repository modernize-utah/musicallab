import { PlanEditor } from "@/components/views/plan-editor";

export const instant = false;
export const metadata = { title: "Plan" };

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlanEditor projectId={id} />;
}
