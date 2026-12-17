import { notFound } from "next/navigation";
import { io } from "next/cache";
import { ProductionScript } from "@/components/views/production-script";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getLicenseService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Script" };

export default async function ProductionPage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  if (!(await getLicenseService().getProduction(actor, licenseId))) notFound();
  return <ProductionScript licenseId={licenseId} />;
}
