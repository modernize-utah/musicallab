"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { PageSection } from "@/components/common/page";
import { ConfirmButton } from "@/components/common/confirm-button";
import { useUnsavedField } from "@/components/common/unsaved-draft";
import { apiFetch } from "@/lib/api";

export function PaymentsPanel({ onPaid }: { onPaid: () => Promise<void> }) {
  const [orderId, setOrderId] = useState("");
  const [reference, setReference] = useState("");
  const [zeffyReference, setZeffyReference] = useState("");
  const [amount, setAmount] = useState("");
  // Fields keep their values after a save, so only a change from the last saved payment is a draft.
  const [paidForm, setPaidForm] = useState({ orderId: "", reference: "" });
  const [confirmedForm, setConfirmedForm] = useState({ zeffyReference: "", amount: "" });
  useUnsavedField("record-payment", orderId !== paidForm.orderId || reference !== paidForm.reference);
  useUnsavedField("confirm-payment", zeffyReference !== confirmedForm.zeffyReference || amount !== confirmedForm.amount);

  const markPaid = useMutation({
    mutationFn: () => apiFetch(`/api/bff/orders/${encodeURIComponent(orderId.trim())}/paid`, { body: { reference } }),
    onSuccess: async () => {
      setPaidForm({ orderId, reference });
      await onPaid();
      toast.success("Payment recorded");
    },
  });
  const confirm = useMutation({
    mutationFn: () =>
      apiFetch("/api/bff/payments/confirm", {
        body: { reference: zeffyReference, amountCents: Math.round(Number(amount) * 100) },
      }),
    onSuccess: async () => {
      setConfirmedForm({ zeffyReference, amount });
      await onPaid();
      toast.success("Payment confirmed");
    },
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <PageSection title="Record a payment" description="For cash or check. The buyer sees the order number after placing an order.">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => event.preventDefault()}
        >
          <FormField label="Order" description="The order number.">
            {(field) => <Input {...field} required value={orderId} onChange={(event) => setOrderId(event.target.value)} />}
          </FormField>
          <FormField label="Reference" description="A check number or receipt.">
            {(field) => <Input {...field} required value={reference} onChange={(event) => setReference(event.target.value)} />}
          </FormField>
          <FormError error={markPaid.error} />
          <FormStatus message={markPaid.isSuccess ? "Payment recorded." : null} />
          <ConfirmButton
            className="w-fit"
            title="Mark this order paid?"
            description="The order's tickets become valid at the door. Only do this after the money has arrived."
            confirmLabel="Mark paid"
            disabled={markPaid.isPending || !orderId.trim() || !reference.trim()}
            onConfirm={() => markPaid.mutate()}
          >
            Mark paid
          </ConfirmButton>
        </form>
      </PageSection>
      <PageSection title="Manual Zeffy confirmation" description="Match a Zeffy payment to an order when the webhook did not arrive.">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            confirm.mutate();
          }}
        >
          <FormField label="Zeffy reference">
            {(field) => <Input {...field} required value={zeffyReference} onChange={(event) => setZeffyReference(event.target.value)} />}
          </FormField>
          <FormField label="Amount (USD)">
            {(field) => (
              <Input {...field} type="number" min={0} step="0.01" inputMode="decimal" required value={amount} onChange={(event) => setAmount(event.target.value)} />
            )}
          </FormField>
          <FormError error={confirm.error} />
          <FormStatus message={confirm.isSuccess ? "Payment confirmed." : null} />
          <Button type="submit" className="w-fit" disabled={confirm.isPending}>
            Confirm payment
          </Button>
        </form>
      </PageSection>
    </div>
  );
}
