"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { EmptyState, LoadingState } from "@/components/common/states";
import { apiFetch } from "@/lib/api";
import { formatCents } from "@/lib/plan";
import { useSeatingCharts, useTicketOffers, type Seat } from "@/hooks/use-tickets";
import { cn } from "@/lib/utils";

type Ticket = { id: string; token?: string; seatId?: string | null };
type Order = { id: string; groupToken?: string; tickets: Ticket[] };

export function SeatSale({ licenseId }: { licenseId: string }) {
  const offers = useTicketOffers(licenseId);
  const charts = useSeatingCharts(licenseId);
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState("");
  const offer = offers.data?.find((item) => item.chartId) ?? offers.data?.[0];
  const seatLabel = (seatId: string | null | undefined) =>
    charts.data?.flatMap((chart) => chart.seats).find((seat) => seat.id === seatId)?.label;

  const buy = useMutation({
    mutationFn: async () =>
      (
        await apiFetch<{ order: Order }>(`/api/bff/productions/${licenseId}/orders`, {
          body: { offerId: offer?.id, quantity: picked.length || 1, seatIds: picked },
        })
      ).order,
  });
  const assign = useMutation({
    mutationFn: (ticketId: string) => apiFetch(`/api/bff/tickets/${ticketId}/assignee`, { body: { name } }),
  });
  const order = buy.data;

  return (
    <PageContainer>
      <PageHeader
        title="Buy tickets"
        description={offer ? `${offer.name} · ${formatCents(offer.priceCents)} each` : undefined}
      />
      {offers.isPending || charts.isPending ? <LoadingState label="Loading seats…" /> : null}
      {offers.data && !offer ? <EmptyState title="No offer yet" description="The production has not opened ticket sales." /> : null}
      <form
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          buy.mutate();
        }}
      >
        {(charts.data ?? []).map((chart) => (
          <PageSection key={chart.id} title={chart.name}>
            {Object.entries(groupSeats(chart.seats)).map(([place, seats]) => (
              <fieldset key={place} className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-medium">{place}</legend>
                <div className="flex flex-wrap gap-2">
                  {seats.map((seat) => {
                    const checked = picked.includes(seat.id);
                    return (
                      <label
                        key={seat.id}
                        className={cn(
                          "flex h-9 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-md border border-border px-3 text-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                          checked && "border-primary bg-primary text-primary-foreground",
                          !seat.free && "cursor-not-allowed opacity-50",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="size-4 accent-primary"
                          disabled={!seat.free}
                          checked={checked}
                          onChange={() =>
                            setPicked((current) => (current.includes(seat.id) ? current.filter((id) => id !== seat.id) : [...current, seat.id]))
                          }
                        />
                        {seat.label}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </PageSection>
        ))}
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={!offer || buy.isPending}>
            Buy seats
          </Button>
          {offer && picked.length ? (
            <span className="text-sm text-muted-foreground">
              {picked.length} selected · {formatCents(offer.priceCents * picked.length)}
            </span>
          ) : null}
        </div>
      </form>
      <FormError error={buy.error} />
      {order ? (
        <PageSection title="Your order">
          <div className="flex flex-col gap-1 text-sm">
            <p>Order {order.id}</p>
            {order.groupToken ? <p>Group token {order.groupToken}</p> : null}
            <ul className="flex flex-col gap-1">
              {order.tickets.map((ticket, index) => (
                <li key={ticket.id}>
                  Ticket {index + 1}
                  {seatLabel(ticket.seatId) ? ` · Seat ${seatLabel(ticket.seatId)}` : ""}
                  {ticket.token ? ` · token ${ticket.token}` : ""}
                </li>
              ))}
            </ul>
          </div>
          {order.tickets[0] ? (
            <form
              className="flex max-w-md items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                assign.mutate(order.tickets[0].id);
              }}
            >
              <FormField label="Assignee" className="flex-1">
                {(field) => <Input {...field} required value={name} onChange={(event) => setName(event.target.value)} />}
              </FormField>
              <Button type="submit" variant="outline" disabled={assign.isPending}>
                Assign seat
              </Button>
            </form>
          ) : null}
          <FormError error={assign.error} />
          <FormStatus message={assign.isSuccess ? `Assigned ${name}` : null} />
        </PageSection>
      ) : null}
    </PageContainer>
  );
}

function groupSeats(seats: Seat[]) {
  return seats.reduce<Record<string, Seat[]>>((groups, seat) => {
    const place = [seat.section, seat.row].filter(Boolean).join(" ") || "House";
    groups[place] = [...(groups[place] ?? []), seat];
    return groups;
  }, {});
}
