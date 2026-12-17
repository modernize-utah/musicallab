import { notFound } from "next/navigation";
import { io } from "next/cache";
import { AnnounceForm } from "@/components/views/announce-form";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAnnouncementService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Announcements" };

export default async function AnnouncePage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const preview = await getAnnouncementService().preview(actor, licenseId, { positions: ["crew"] });
  if (!preview) notFound();
  return <AnnounceForm licenseId={licenseId} />;
}
