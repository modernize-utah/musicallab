import { io } from "next/cache";
import { InviteAccept } from "@/components/views/invite-accept";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { notFound } from "next/navigation";

export const instant = false;
export const metadata = { title: "Production invite" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  await io();
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const { token } = await params;
  return <InviteAccept token={token} />;
}
