import { ScriptEditor } from "@/components/views/script-editor";

export const instant = false;
export const metadata = { title: "Working script" };

export default async function ScriptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ScriptEditor projectId={id} />;
}
