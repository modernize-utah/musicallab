import { notFound } from "next/navigation";
import { io } from "next/cache";
import { PitchEditor } from "@/components/views/pitch-editor";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPitchService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Edit pitch" };

export default async function PitchEditorPage({ params }: { params: Promise<{ id: string }> }) {
  await io();
  const { id } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  if (!(await getPitchService().get(actor, id))) notFound();
  return <PitchEditor pitchId={id} />;
}
