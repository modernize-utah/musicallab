"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { CodesPanel } from "@/components/tickets/codes-panel";
import { OffersPanel } from "@/components/tickets/offers-panel";
import { PaymentsPanel } from "@/components/tickets/payments-panel";
import { SeatingPanel } from "@/components/tickets/seating-panel";
import { useProductionPeople } from "@/hooks/use-production-people";
import { queryKeys } from "@/lib/query-keys";
import { useSeatingCharts, useSellerLeaderboard } from "@/hooks/use-tickets";

export function TicketDesk({ licenseId }: { licenseId: string }) {
  const client = useQueryClient();
  const { people, nameOf } = useProductionPeople(licenseId);
  const [chartId, setChartId] = useState("");
  const charts = useSeatingCharts(licenseId);
  const sellers = useSellerLeaderboard(licenseId);

  return (
    <PageContainer size="wide">
      <PageHeader
        title="Tickets"
        description="Sell tickets, set up seating and codes, and record payments."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`/app/productions/${licenseId}/buy`}>Buy tickets</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/app/productions/${licenseId}/door`}>Door</Link>
            </Button>
          </>
        }
      />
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
            onSaved={async (chart) => {
              setChartId(chart.id);
              await charts.refetch();
            }}
          />
        </TabsContent>
        <TabsContent value="codes">
          <CodesPanel licenseId={licenseId} people={people} />
        </TabsContent>
        <TabsContent value="payments">
          <PaymentsPanel onPaid={() => client.invalidateQueries({ queryKey: queryKeys.productions.leaderboard(licenseId) })} />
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
              <p className="text-sm text-muted-foreground">No referral sales yet.</p>
            )}
          </PageSection>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
