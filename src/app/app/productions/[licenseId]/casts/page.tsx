import { notFound } from "next/navigation";
import { io } from "next/cache";
import { CastBoard } from "@/components/views/cast-board";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAuditionService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Casts" };

export default async function CastsPage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const board = await getAuditionService().board(actor, licenseId);
  if (!board) notFound();
  return <CastBoard licenseId={licenseId} />;
}
