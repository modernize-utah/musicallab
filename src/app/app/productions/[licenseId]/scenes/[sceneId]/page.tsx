import { notFound } from "next/navigation";
import { io } from "next/cache";
import { SceneReader } from "@/components/views/scene-reader";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getScriptDeliveryService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Scene" };

export default async function ScenePage({ params }: { params: Promise<{ licenseId: string; sceneId: string }> }) {
  await io();
  const { licenseId, sceneId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const scene = await getScriptDeliveryService().readScene(actor, licenseId, sceneId);
  if (!scene) notFound();
  return <SceneReader licenseId={licenseId} scene={scene} />;
}
