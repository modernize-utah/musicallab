import { VersionReader } from "@/components/views/version-reader";

export const instant = false;
export const metadata = { title: "Version" };

export default async function VersionPage({ params }: { params: Promise<{ id: string; versionId: string }> }) {
  const { id, versionId } = await params;
  return <VersionReader projectId={id} versionId={versionId} />;
}