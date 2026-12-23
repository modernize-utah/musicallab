import Link from "next/link";
import { io } from "next/cache";
import { PageHeader, PublicPage } from "@/components/common/page";
import { PublicHeader } from "@/components/layout/public-header";
import { Button } from "@/components/ui/button";
import { TicketSale } from "@/components/views/ticket-sale";
import { isResponse, requireSession } from "@/server/auth/require-session";

export const instant = false;

export default async function PublicTicketsPage({ params }: { params: Promise<{ licenseId: string }> }) {
  await io();
  const { licenseId } = await params;
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return (
      <>
        <PublicHeader />
        <PublicPage>
          <PageHeader title="Buy tickets" description="Sign in to buy tickets." />
          <Button asChild className="w-fit">
            <Link href={`/sign-in?callbackUrl=/productions/${licenseId}/tickets`}>Sign in</Link>
          </Button>
        </PublicPage>
      </>
    );
  }
  return (
    <>
      <PublicHeader />
      <TicketSale licenseId={licenseId} />
    </>
  );
}
