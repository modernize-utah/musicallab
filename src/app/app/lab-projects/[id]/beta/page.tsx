import { BetaPackage } from "@/components/views/beta-package";

export const instant = false;
export const metadata = { title: "Beta materials" };

export default async function BetaPackagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BetaPackage projectId={id} />;
}
