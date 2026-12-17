import { notFound } from "next/navigation";
import { io } from "next/cache";
import { ProgramDesk } from "@/components/views/program-desk";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getProgramService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Program" };

export default async function ProgramPage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const program = await getProgramService().editor(actor, licenseId);
  if (!program) notFound();
  return <ProgramDesk licenseId={licenseId} />;
}
