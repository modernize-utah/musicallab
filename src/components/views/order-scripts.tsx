"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmButton } from "@/components/common/confirm-button";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { PageContainer, PageHeader } from "@/components/common/page";
import { UnsavedDraftNotice } from "@/components/common/unsaved-draft";
import { apiFetch } from "@/lib/api";
import { formatCents } from "@/lib/plan";

type PlacedOrder = {
  id: string;
  quantity: number;
  unitPriceCents: number;
  recipientName: string;
  address: string;
  status: string;
};

export function OrderScripts({ licenseId, unitPriceCents }: { licenseId: string; unitPriceCents: number }) {
  const [quantity, setQuantity] = useState("1");
  const [recipientName, setRecipientName] = useState("");
  const [address, setAddress] = useState("");
  // The form keeps its values after an order, so only a change from the last placed order is a draft.
  const [ordered, setOrdered] = useState({ quantity: "1", recipientName: "", address: "" });
  const parsedQuantity = Number(quantity);
  const safeQuantity = Number.isInteger(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 0;
  const totalCents = safeQuantity * unitPriceCents;

  const order = useMutation({
    mutationFn: async () =>
      (
        await apiFetch<{ order: PlacedOrder }>(`/api/bff/productions/${licenseId}/script-orders`, {
          body: { quantity: Number(quantity), recipientName, address },
        })
      ).order,
    onSuccess: () => {
      setOrdered({ quantity, recipientName, address });
      toast.success("Script order placed");
    },
  });
  const cancel = useMutation({
    mutationFn: async (orderId: string) =>
      (
        await apiFetch<{ order: PlacedOrder }>(`/api/bff/productions/${licenseId}/script-orders/${orderId}/cancel`, {
          method: "POST",
        })
      ).order,
    onSuccess: (cancelled) => {
      order.reset();
      toast.success("Script order cancelled");
      setPlaced(cancelled);
    },
  });
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const current = cancel.data ?? order.data ?? placed;

  return (
    <PageContainer size="narrow">
      <PageHeader
        title="Order scripts"
        description={`Printed scripts, shipped to you. Unit price ${formatCents(unitPriceCents)}.`}
        back={{ href: `/app/productions/${licenseId}`, label: "Script" }}
      />
      <UnsavedDraftNotice
        dirty={quantity !== ordered.quantity || recipientName !== ordered.recipientName || address !== ordered.address}
      />
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          order.mutate();
        }}
      >
        <FormField label="Quantity">
          {(field) => (
            <Input {...field} type="number" min={1} step={1} required className="w-32" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          )}
        </FormField>
        <FormField label="Recipient name">
          {(field) => <Input {...field} required autoComplete="name" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} />}
        </FormField>
        <FormField label="Address">
          {(field) => <Textarea {...field} required autoComplete="street-address" value={address} onChange={(event) => setAddress(event.target.value)} />}
        </FormField>
        <p>Total {formatCents(totalCents)}</p>
        <FormError error={order.error ?? cancel.error} />
        {current ? (
          <div className="flex flex-col gap-2">
            <FormStatus
              message={`Order ${current.id} · Quantity ${current.quantity} · Total ${formatCents(current.quantity * current.unitPriceCents)} · ${current.status}. Stored unit price ${formatCents(current.unitPriceCents)}`}
            />
            <p className="text-sm">Stored unit price {formatCents(current.unitPriceCents)}</p>
            <p className="text-sm text-muted-foreground">Quantity {current.quantity}</p>
            <p className="text-sm text-muted-foreground">Total {formatCents(current.quantity * current.unitPriceCents)}.</p>
            <p className="text-sm">{current.status}</p>
            {current.status === "requested" ? (
              <ConfirmButton
                title="Cancel this script order?"
                description={`Cancel order ${current.id} for ${current.recipientName}.`}
                confirmLabel="Cancel order"
                destructive
                onConfirm={() => cancel.mutate(current.id)}
              >
                Cancel order
              </ConfirmButton>
            ) : (
              <p className="text-sm text-muted-foreground">This order is {current.status} and cannot be changed here.</p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Earlier orders cannot be listed on this screen.</p>
        )}
        <Button type="submit" className="w-fit" disabled={order.isPending}>
          Place order
        </Button>
      </form>
    </PageContainer>
  );
}
