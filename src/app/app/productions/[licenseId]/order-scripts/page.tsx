import { notFound } from "next/navigation";
import { io } from "next/cache";
import { PageContainer, PageHeader } from "@/components/common/page";
import { OrderScripts } from "@/components/views/order-scripts";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getScriptDeliveryService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Order scripts" };

export default async function OrderScriptsPage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const preview = await getScriptDeliveryService().previewOrder(actor, licenseId);
  if (!preview) notFound();
  if (!preview.canOrder) {
    return (
      <PageContainer>
        <PageHeader
          title="Order scripts"
          description="Only a company admin can order scripts."
          back={{ href: `/app/productions/${licenseId}`, label: "Script" }}
        />
      </PageContainer>
    );
  }
  return <OrderScripts licenseId={licenseId} unitPriceCents={preview.unitPriceCents} />;
}
