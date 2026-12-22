"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageActions, PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { CodesPanel } from "@/components/tickets/codes-panel";
import { OffersPanel } from "@/components/tickets/offers-panel";
import { PaymentsPanel } from "@/components/tickets/payments-panel";
import { UnsavedDraftProvider } from "@/components/common/unsaved-draft";
import { SeatingPanel } from "@/components/tickets/seating-panel";
import { useProductionPeople } from "@/hooks/use-production-people";
import { queryKeys } from "@/lib/query-keys";
import { useSeatingCharts, useSellerLeaderboard, useTicketOffers } from "@/hooks/use-tickets";

export function TicketDesk({ licenseId }: { licenseId: string }) {
  const client = useQueryClient();
  const { people, nameOf } = useProductionPeople(licenseId);
  const [chartId, setChartId] = useState("");
  const charts = useSeatingCharts(licenseId);
  const sellers = useSellerLeaderboard(licenseId);
  const offers = useTicketOffers(licenseId);
  const canManage = offers.data?.canManage === true;
  const deskReady = Boolean(offers.data);

  return (
    <PageContainer size="wide">
      <PageHeader
        title="Tickets"
        description="Sell tickets, set up seating and codes, and record payments."
        actions={
          <PageActions
            primary={
              <Button asChild>
                <Link href={`/app/productions/${licenseId}/buy`}>Buy seats</Link>
              </Button>
            }
            secondary={
              <Button variant="outline" asChild>
                <Link href={`/app/productions/${licenseId}/door`}>Door</Link>
              </Button>
            }
          />
        }
      />
      <UnsavedDraftProvider>
      <Tabs defaultValue="offers" className="gap-6">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
          <TabsTrigger value="offers">Offers</TabsTrigger>
          <TabsTrigger value="seating">Seating</TabsTrigger>
          <TabsTrigger value="codes">Codes</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="sellers">Sellers</TabsTrigger>
        </TabsList>
        <TabsContent value="offers">
          <OffersPanel licenseId={licenseId} charts={charts.data ?? []} chartId={chartId} onChartChange={setChartId} />
        </TabsContent>
        <TabsContent value="seating">
          <SeatingPanel
            licenseId={licenseId}
            charts={charts.data ?? []}
            canManage={!deskReady || canManage}
            onSaved={async (chart) => {
              setChartId(chart.id);
              await charts.refetch();
            }}
          />
        </TabsContent>
        <TabsContent value="codes">
          <CodesPanel licenseId={licenseId} people={people} canManage={!deskReady || canManage} />
        </TabsContent>
        <TabsContent value="payments">
          {!deskReady || canManage ? (
            <PaymentsPanel onPaid={() => client.invalidateQueries({ queryKey: queryKeys.productions.leaderboard(licenseId) })} />
          ) : (
            <PageSection title="Payments" description="Staff record cash, check, or a Zeffy confirmation here.">
              <p className="text-sm text-muted-foreground">Only production staff can mark an order paid.</p>
            </PageSection>
          )}
        </TabsContent>
        <TabsContent value="sellers">
          <PageSection title="Leaderboard" description="Paid tickets sold with each member's referral code.">
            {sellers.data?.length ? (
              <ol className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
                {sellers.data.map((seller) => (
                  <li key={seller.userId} className="px-4 py-2">
                    {nameOf(seller.userId)} · {seller.tickets}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">No referral sales yet. Paid orders with a referral code appear here.</p>
            )}
          </PageSection>
        </TabsContent>
      </Tabs>
      </UnsavedDraftProvider>
    </PageContainer>
  );
}
