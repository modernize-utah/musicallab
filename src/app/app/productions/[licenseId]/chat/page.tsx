import { notFound } from "next/navigation";
import { io } from "next/cache";
import { ChatRoom } from "@/components/views/chat-room";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getChatService } from "@/server/composition";

export const instant = false;
export const metadata = { title: "Chat" };

export default async function ChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ licenseId: string }>;
  searchParams: Promise<{ with?: string }>;
}) {
  await io();
  const { licenseId } = await params;
  const { with: withUser } = await searchParams;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  const channels = await getChatService().listChannels(actor, licenseId);
  if (!channels) notFound();
  return <ChatRoom licenseId={licenseId} withUser={withUser ?? ""} />;
}
