import { io } from "next/cache";
import { notFound } from "next/navigation";
import { LabProjectNav } from "@/components/layout/section-nav";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getLabProjectService } from "@/server/composition";

export const instant = false;

export default async function LabProjectLayout({ children, params }: LayoutProps<"/app/lab-projects/[id]">) {
  await io();
  const { id } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) notFound();
  if (!(await getLabProjectService().get(actor, id))) notFound();
  return (
    <>
      <LabProjectNav />
      {children}
    </>
  );
}
