import { DemoPackage } from "@/components/views/demo-package";

export const instant = false;
export const metadata = { title: "Demo" };

export default async function DemoPackagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DemoPackage projectId={id} />;
}
