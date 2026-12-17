import { notFound } from "next/navigation";
import { io } from "next/cache";
import { ApplyForm } from "@/components/views/apply-form";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAuditionService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Apply" };

export default async function ApplyPage({ params }: { params: Promise<{ auditionId: string }> }) {
  await io();
  const { auditionId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const audition = await getAuditionService().readAudition(actor, auditionId);
  if (!audition) notFound();
  return <ApplyForm auditionId={auditionId} />;
}
