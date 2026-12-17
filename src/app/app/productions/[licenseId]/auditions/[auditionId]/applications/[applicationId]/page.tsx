import { notFound } from "next/navigation";
import { io } from "next/cache";
import { ApplicationReview } from "@/components/views/application-review";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAuditionService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Application" };

export default async function ApplicationPage({ params }: { params: Promise<{ auditionId: string; applicationId: string }> }) {
  await io();
  const { auditionId, applicationId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const application = await getAuditionService().readApplication(actor, applicationId);
  if (!application || !("notes" in application)) notFound();
  return <ApplicationReview auditionId={auditionId} applicationId={applicationId} />;
}
