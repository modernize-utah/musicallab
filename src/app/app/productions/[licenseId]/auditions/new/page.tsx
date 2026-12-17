import { notFound } from "next/navigation";
import { io } from "next/cache";
import { AuditionForm } from "@/components/views/audition-form";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAuditionService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "New audition" };

export default async function NewAuditionPage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const access = await getAuditionService().access(actor, licenseId);
  if (!access?.canManage) notFound();
  return <AuditionForm licenseId={licenseId} />;
}
