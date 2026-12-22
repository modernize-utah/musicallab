"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { EmptyState, LoadingState } from "@/components/common/states";
import { UnsavedDraftNotice } from "@/components/common/unsaved-draft";
import { apiFetch } from "@/lib/api";
import { formatCents } from "@/lib/plan";
import { useCheckout, usePaymentsConfig } from "@/hooks/use-payments";
import { useSeatingCharts, useTicketOffers, type Seat } from "@/hooks/use-tickets";
import { cn } from "@/lib/utils";

type Ticket = { id: string; token?: string; seatId?: string | null };
type Order = { id: string; totalCents: number; status: string; groupToken?: string; tickets: Ticket[] };

export function SeatSale({ licenseId }: { licenseId: string }) {
  const offers = useTicketOffers(licenseId);
  const charts = useSeatingCharts(licenseId);
  const configured = usePaymentsConfig();
  const [chosen, setChosen] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [quantity, setQuantity] = useState("1");
  const [name, setName] = useState("");
  const [assignedToken, setAssignedToken] = useState("");
  const list = offers.data?.offers ?? [];
  const offerId = chosen || list.find((item) => item.chartId)?.id || list[0]?.id || "";
  const offer = list.find((item) => item.id === offerId);
  const chart = charts.data?.find((item) => item.id === offer?.chartId);
  const reserved = Boolean(offer?.chartId);
  const count = reserved ? picked.length : Number(quantity) || 0;
  const seatLabel = (seatId: string | null | undefined) =>
    charts.data?.flatMap((item) => item.seats).find((seat) => seat.id === seatId)?.label;

  const buy = useMutation({
    mutationFn: async () =>
      (
        await apiFetch<{ order: Order }>(`/api/bff/productions/${licenseId}/orders`, {
          body: reserved
            ? { offerId: offer?.id, quantity: picked.length, seatIds: picked }
            : { offerId: offer?.id, quantity: Number(quantity) },
        })
      ).order,
  });
  const assign = useMutation({
    mutationFn: (ticketId: string) => apiFetch<{ token: string }>(`/api/bff/tickets/${ticketId}/assignee`, { body: { name } }),
    onSuccess: (body) => setAssignedToken(body.token),
  });
  const pay = useCheckout();
  const order = buy.data;
  // Once an order holds the seats, the picks are not a draft; a typed assignee name is until it is saved.
  const draftDirty = order ? !assign.isSuccess && name.trim() !== "" : reserved ? picked.length > 0 : quantity !== "1";

  return (
    <PageContainer>
      <PageHeader
        title="Buy seats"
        description="Reserved seating for this production. Placing an order holds an unpaid reservation until payment is recorded."
      />
      <UnsavedDraftNotice dirty={draftDirty} />
      {offers.isPending || charts.isPending ? <LoadingState label="Loading seats…" /> : null}
      {offers.data && !offer ? <EmptyState title="No offer yet" description="The production has not opened ticket sales." /> : null}
      {offer ? (
        <FormField label="Offer">
          {(field) => (
            <NativeSelect
              {...field}
              value={offerId}
              onChange={(event) => {
                setChosen(event.target.value);
                setPicked([]);
              }}
            >
              {list.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </FormField>
      ) : null}
      {offer ? (
        <p className="text-sm text-muted-foreground">
          {offer.name} · {formatCents(offer.priceCents)} each
          {count ? ` · Quantity ${count} · ${formatCents(offer.priceCents * count)}` : ""}
        </p>
      ) : null}
      <form
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          buy.mutate();
        }}
      >
        {reserved && chart ? (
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
                          "flex min-h-11 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-md border border-border px-3 text-sm has-focus-visible:ring-3 has-focus-visible:ring-ring",
                          checked && "border-primary bg-primary text-primary-foreground",
                          !seat.free && "cursor-not-allowed",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="size-4 accent-primary"
                          disabled={!seat.free}
                          aria-label={seat.free ? seat.label : `${seat.label} taken`}
                          checked={checked}
                          onChange={() =>
                            setPicked((current) => (current.includes(seat.id) ? current.filter((id) => id !== seat.id) : [...current, seat.id]))
                          }
                        />
                        {seat.label}
                        {seat.free ? null : <span>Taken</span>}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </PageSection>
        ) : null}
        {offer && !reserved ? (
          <FormField label="Quantity" description="General admission. No seat is chosen.">
            {(field) => (
              <Input {...field} type="number" min={1} step={1} required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
            )}
          </FormField>
        ) : null}
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={!offer || buy.isPending || (reserved && !picked.length)}>
            {reserved ? "Buy seats" : "Place order"}
          </Button>
          {offer && count ? (
            <span className="text-sm text-muted-foreground">
              {count} selected · {formatCents(offer.priceCents * count)}
            </span>
          ) : null}
        </div>
      </form>
      <FormError error={buy.error} />
      {order ? (
        <PageSection title="Your order">
          <div className="flex flex-col gap-1 text-sm">
            <p>Order {order.id}</p>
            <p>Total {formatCents(order.totalCents)}.</p>
            <p>{order.status === "awaiting_payment" ? "This order is unpaid." : "The service recorded a payment."}</p>
            {order.status === "awaiting_payment" ? <p>This is an unpaid reservation.</p> : null}
            {order.groupToken ? <p>Group token {order.groupToken}</p> : null}
            {assignedToken ? <p>Ticket token {assignedToken}</p> : null}
            <ul className="flex flex-col gap-1">
              {order.tickets.map((ticket, index) => (
                <li key={ticket.id}>
                  Ticket {index + 1}
                  {seatLabel(ticket.seatId) ? ` · Seat ${seatLabel(ticket.seatId)}` : reserved ? "" : " · General admission"}
                  {ticket.token && !assignedToken ? ` · token ${ticket.token}` : ""}
                </li>
              ))}
            </ul>
          </div>
          {order.tickets[0] && reserved ? (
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
          {order.status === "awaiting_payment" && configured ? (
            <Button type="button" className="w-fit" disabled={pay.isPending} onClick={() => pay.mutate({ purpose: "ticket_order", localId: order.id })}>
              Pay with Zeffy
            </Button>
          ) : null}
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
