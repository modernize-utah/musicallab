import { notFound } from "next/navigation";
import { io } from "next/cache";
import { ScheduleBoard } from "@/components/views/schedule-board";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getScheduleService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Schedule" };

export default async function SchedulePage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const board = await getScheduleService().list(actor, licenseId);
  if (!board) notFound();
  return <ScheduleBoard licenseId={licenseId} />;
}
