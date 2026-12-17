import { io } from "next/cache";
import { PaymentReturn } from "@/components/views/payment-return";

export const instant = false;

export default async function PaymentReturnPage({ searchParams }: { searchParams: Promise<{ purpose?: string; localId?: string }> }) {
  await io();
  const query = await searchParams;
  return <PaymentReturn purpose={query.purpose ?? ""} localId={query.localId ?? ""} />;
}
