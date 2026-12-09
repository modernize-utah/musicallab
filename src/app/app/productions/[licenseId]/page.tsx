import { ProductionScript } from "@/components/views/production-script";

export const instant = false;

export default async function ProductionPage({ params }: { params: Promise<{ licenseId: string }> }) {
  const { licenseId } = await params;
  return <ProductionScript licenseId={licenseId} />;
}
