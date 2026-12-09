import { PitchEditor } from "@/components/views/pitch-editor";

export const instant = false;
export const metadata = { title: "Edit pitch" };

export default async function PitchEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PitchEditor pitchId={id} />;
}
