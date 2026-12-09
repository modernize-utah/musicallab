import { AssetLibrary } from "@/components/views/asset-library";

export const instant = false;
export const metadata = { title: "Assets" };

export default async function AssetsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AssetLibrary projectId={id} />;
}
