import { io } from "next/cache";
import { notFound } from "next/navigation";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPlatformService } from "@/server/composition";

export const instant = false;

export default async function StaffLayout({ children }: LayoutProps<"/app/staff">) {
  await io();
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor) || !(await getPlatformService().isStaff(actor))) notFound();
  return children;
}
