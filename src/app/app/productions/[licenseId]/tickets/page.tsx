import { notFound } from "next/navigation";
import { io } from "next/cache";
import { TicketDesk } from "@/components/views/ticket-desk";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getTicketService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Tickets" };

export default async function TicketsPage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const board = await getTicketService().leaderboard(actor, licenseId);
  if (!board) notFound();
  return <TicketDesk licenseId={licenseId} />;
}
