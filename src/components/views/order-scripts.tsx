"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { PageContainer, PageHeader } from "@/components/common/page";
import { apiFetch } from "@/lib/api";
import { formatCents } from "@/lib/plan";

export function OrderScripts({ licenseId, unitPriceCents }: { licenseId: string; unitPriceCents: number }) {
  const [quantity, setQuantity] = useState("1");
  const [recipientName, setRecipientName] = useState("");
  const [address, setAddress] = useState("");
  const order = useMutation({
    mutationFn: async () =>
      (
        await apiFetch<{ order: { unitPriceCents: number } }>(`/api/bff/productions/${licenseId}/script-orders`, {
          body: { quantity: Number(quantity), recipientName, address },
        })
      ).order,
    onSuccess: () => toast.success("Script order placed"),
  });

  return (
    <PageContainer size="narrow">
      <PageHeader title="Order scripts" description={`Printed scripts, shipped to you. Unit price ${formatCents(unitPriceCents)}.`} />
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
        <FormError error={order.error} />
        <FormStatus message={order.data ? `Stored unit price ${formatCents(order.data.unitPriceCents)}` : null} />
        <Button type="submit" className="w-fit" disabled={order.isPending}>
          Place order
        </Button>
      </form>
    </PageContainer>
  );
}
