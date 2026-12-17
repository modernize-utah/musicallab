import { notFound } from "next/navigation";
import { io } from "next/cache";
import { AuditionRoster } from "@/components/views/audition-roster";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAuditionService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Auditions" };

export default async function AuditionPage({ params }: { params: Promise<{ licenseId: string; auditionId: string }> }) {
  await io();
  const { licenseId, auditionId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const audition = await getAuditionService().readAudition(actor, auditionId);
  if (!audition?.canManage) notFound();
  return <AuditionRoster licenseId={licenseId} auditionId={auditionId} />;
}
