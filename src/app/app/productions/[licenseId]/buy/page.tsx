import { notFound } from "next/navigation";
import { io } from "next/cache";
import { SeatSale } from "@/components/views/seat-sale";
import { isResponse, requireSession } from "@/server/auth/require-session";

export const instant = false;
export const metadata = { title: "Buy tickets" };

export default async function BuyPage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  return <SeatSale licenseId={licenseId} />;
}
