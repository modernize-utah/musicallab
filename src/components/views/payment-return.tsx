"use client";

import { Button } from "@/components/ui/button";
import { FormError } from "@/components/common/form-field";
import { PageHeader, PublicPage } from "@/components/common/page";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useCheckout, usePaymentsConfig, usePaymentStatus } from "@/hooks/use-payments";
import { formatCents } from "@/lib/plan";

function noun(purpose: string) {
  if (purpose === "contribution") return "contribution";
  if (purpose === "license_fee") return "license";
  return "order";
}

export function PaymentReturn({ purpose, localId }: { purpose: string; localId: string }) {
  const configured = usePaymentsConfig();
  const status = usePaymentStatus(purpose, localId);
  const checkout = useCheckout();
  const payment = status.data;
  const paid = payment?.status === "paid";

  return (
    <PublicPage>
      <PageHeader title="Payment" description="Payment goes through Zeffy. This page does not charge a card." />
      {!purpose || !localId ? <p>This link is missing the payment it refers to.</p> : null}
      {status.isLoading ? <LoadingState label="Loading payment…" rows={2} /> : null}
      {status.error ? <ErrorState error={status.error} retry={() => void status.refetch()} /> : null}
      {payment ? (
        <div className="flex flex-col gap-1 rounded-lg border border-border p-4 text-sm">
          <p className="font-medium">{`This ${noun(purpose)} is ${paid ? "paid" : "unpaid"}.`}</p>
          <p>{`Amount ${formatCents(payment.amountCents)}`}</p>
          {payment.reference ? <p className="break-all">{`Reference ${payment.reference}`}</p> : null}
        </div>
      ) : null}
      {configured === false ? <p className="text-sm text-muted-foreground">Online checkout is unavailable.</p> : null}
      {configured && payment && !paid ? (
        <Button
          type="button"
          className="w-fit"
          disabled={checkout.isPending || checkout.isSuccess}
          onClick={() => checkout.mutate({ purpose, localId })}
        >
          {checkout.isPending || checkout.isSuccess ? "Opening Zeffy…" : "Pay with Zeffy"}
        </Button>
      ) : null}
      <FormError error={checkout.error} />
    </PublicPage>
  );
}
