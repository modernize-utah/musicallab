import { notFound } from "next/navigation";
import { io } from "next/cache";
import { PeopleRoster } from "@/components/views/people-roster";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPeopleService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "People" };

export default async function PeoplePage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const roster = await getPeopleService().list(actor, licenseId);
  if (!roster) notFound();
  return <PeopleRoster licenseId={licenseId} />;
}
