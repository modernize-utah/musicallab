import { getPaymentService } from "@/server/composition";

export function GET() {
  return Response.json({ configured: getPaymentService().configured() });
}
