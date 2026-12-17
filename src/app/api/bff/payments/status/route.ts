import { bffRoute, invalidRequest } from "@/server/bff";
import { getPaymentService } from "@/server/composition";
import { PAYMENT_PURPOSES, type PaymentPurpose } from "@/server/payments/zeffy";

export const GET = bffRoute({
  notFound: "Payment was not found",
  run: async ({ actor, request }) => {
    const url = new URL(request.url);
    const purpose = url.searchParams.get("purpose");
    const localId = url.searchParams.get("localId") ?? "";
    if (!localId || !PAYMENT_PURPOSES.includes(purpose as PaymentPurpose)) return invalidRequest();
    const payment = await getPaymentService().status(actor, purpose as PaymentPurpose, localId);
    return payment && Response.json({ payment });
  },
});
