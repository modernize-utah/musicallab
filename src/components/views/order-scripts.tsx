"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { readJson } from "@/lib/api";
import { formatCents } from "@/lib/plan";

export function OrderScripts({ licenseId, unitPriceCents }: { licenseId: string; unitPriceCents: number }) {
  const [quantity, setQuantity] = useState("1");
  const [recipientName, setRecipientName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [price, setPrice] = useState<number | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <h1 className="text-3xl font-semibold">Order scripts</h1>
      <p>Unit price {formatCents(unitPriceCents)}</p>
      <form
        className="flex max-w-sm flex-col gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          setError("");
          try {
            const body = await readJson<{ order: { unitPriceCents: number } }>(
              await fetch(`/api/bff/productions/${licenseId}/script-orders`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ quantity: Number(quantity), recipientName, address }),
              }),
            );
            setPrice(body.order.unitPriceCents);
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Request failed");
          } finally {
            setPending(false);
          }
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="quantity">Quantity</Label>
          <Input id="quantity" inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="recipient-name">Recipient name</Label>
          <Input id="recipient-name" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="address">Address</Label>
          <Textarea id="address" value={address} onChange={(event) => setAddress(event.target.value)} />
        </div>
        {error ? <p>{error}</p> : null}
        {price !== null ? <p>Stored unit price {formatCents(price)}</p> : null}
        <Button type="submit" disabled={pending}>
          Place order
        </Button>
      </form>
    </main>
  );
}
