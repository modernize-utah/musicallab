import { notFound } from "next/navigation";
import { io } from "next/cache";
import { DoorDesk } from "@/components/views/door-desk";
import { isResponse, requireSession } from "@/server/auth/require-session";

export const instant = false;
export const metadata = { title: "Door" };

export default async function DoorPage() {
  await io();
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  return <DoorDesk />;
}
