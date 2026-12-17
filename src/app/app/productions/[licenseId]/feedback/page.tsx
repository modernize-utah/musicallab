import { notFound } from "next/navigation";
import { io } from "next/cache";
import { FeedbackForm } from "@/components/views/feedback-form";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getReleaseService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Feedback" };

export default async function FeedbackPage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const feedback = await getReleaseService().packetForm(actor, licenseId);
  if (!feedback) notFound();
  return <FeedbackForm licenseId={licenseId} />;
}
