import { notFound } from "next/navigation";
import { io } from "next/cache";
import { NoticesList } from "@/components/views/notices-list";
import { isResponse, requireSession } from "@/server/auth/require-session";

export const instant = false;
export const metadata = { title: "Notices" };

export default async function NoticesPage() {
  await io();
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  return <NoticesList />;
}
