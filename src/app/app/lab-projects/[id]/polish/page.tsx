import { notFound } from "next/navigation";
import { io } from "next/cache";
import { PolishDesk } from "@/components/views/polish-desk";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getReleaseService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Polish" };

export default async function PolishPage({ params }: { params: Promise<{ id: string }> }) {
  await io();
  const { id } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const polish = await getReleaseService().polishBoard(actor, id);
  if (!polish) notFound();
  return <PolishDesk projectId={id} />;
}
