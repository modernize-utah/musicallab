"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/common/form-field";
import { PageHeader, PublicPage } from "@/components/common/page";
import { StatusBadge } from "@/components/common/status-badge";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useCheckout, usePaymentStatus, usePaymentsConfigQuery } from "@/hooks/use-payments";
import { formatCents } from "@/lib/plan";

function noun(purpose: string) {
  if (purpose === "contribution") return "contribution";
  if (purpose === "license_fee") return "license";
  return "order";
}

export function PaymentReturn({ purpose, localId }: { purpose: string; localId: string }) {
  const config = usePaymentsConfigQuery();
  const configured = config.data ? config.data.configured === true : undefined;
  const status = usePaymentStatus(purpose, localId);
  const checkout = useCheckout();
  const payment = status.data;
  const paid = payment?.status === "paid";
  const missing = !purpose || !localId;

  return (
    <PublicPage size="narrow">
      <PageHeader
        title="Payment"
        description="Payment goes through Zeffy. This page does not charge a card."
        back={{ href: "/catalog", label: "Back to catalog" }}
      />
      {missing ? (
        <ErrorState error={new Error("This link is missing the payment it refers to.")} />
      ) : null}
      {status.isLoading ? <LoadingState label="Loading payment…" rows={2} /> : null}
      {status.error ? <ErrorState error={status.error} retry={() => void status.refetch()} /> : null}
      {payment ? (
        <div className="flex flex-col gap-4 rounded-xl border border-border p-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={paid ? "success" : "warning"}>{paid ? "Paid" : "Unpaid"}</StatusBadge>
            <p className="font-medium">{`This ${noun(purpose)} is ${paid ? "paid" : "unpaid"}.`}</p>
          </div>
          <p className="text-2xl font-semibold tracking-tight">{formatCents(payment.amountCents)}</p>
          <p className="text-sm text-muted-foreground">{`Amount ${formatCents(payment.amountCents)}`}</p>
          {payment.reference ? <p className="break-all text-sm text-muted-foreground">{`Reference ${payment.reference}`}</p> : null}
          {paid ? (
            <Button variant="outline" className="w-fit" asChild>
              <Link href="/app">Continue to Musical Lab</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
      {config.error ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">Checkout could not be loaded.</p>
          <Button type="button" variant="outline" className="w-fit" onClick={() => void config.refetch()}>
            Try again
          </Button>
        </div>
      ) : null}
      {configured === false ? <p className="text-sm text-muted-foreground">Online checkout is unavailable.</p> : null}
      {configured && payment && !paid ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">Finish payment to complete this {noun(purpose)}.</p>
          <Button
            type="button"
            className="w-fit"
            disabled={checkout.isPending || checkout.isSuccess}
            onClick={() => checkout.mutate({ purpose, localId })}
          >
            {checkout.isPending || checkout.isSuccess ? "Opening Zeffy…" : "Pay with Zeffy"}
          </Button>
        </div>
      ) : null}
      <FormError error={checkout.error} />
    </PublicPage>
  );
}
