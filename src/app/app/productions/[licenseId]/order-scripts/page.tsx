import { notFound } from "next/navigation";
import { io } from "next/cache";
import { OrderScripts } from "@/components/views/order-scripts";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getScriptDeliveryService } from "@/server/composition";

export const instant = false;

export default async function OrderScriptsPage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const preview = await getScriptDeliveryService().previewOrder(actor, licenseId);
  if (!preview) notFound();
  if (!preview.canOrder) {
    return (
      <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
        <h1 className="text-3xl font-semibold">Order scripts</h1>
        <p>Only a company admin can order scripts.</p>
      </main>
    );
  }
  return <OrderScripts licenseId={licenseId} unitPriceCents={preview.unitPriceCents} />;
}
