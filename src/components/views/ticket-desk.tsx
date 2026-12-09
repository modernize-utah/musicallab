"use client";

import { FormEvent, useState } from "react";

export function TicketDesk({ licenseId }: { licenseId: string }) {
  const [name, setName] = useState("Adult");
  const [price, setPrice] = useState("1000");
  const [quantity, setQuantity] = useState("10");
  const [message, setMessage] = useState("");

  async function createOffer(event: FormEvent) {
    event.preventDefault();
    const response = await fetch(`/api/bff/productions/${licenseId}/offers`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, priceCents: Number(price), quantity: Number(quantity) }),
    });
    setMessage(response.ok ? "Offer saved. Payment goes through Zeffy in the next step." : "The offer could not be saved");
  }

  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-8">
      <h1 className="text-3xl font-semibold">Tickets</h1>
      <p>Payment goes through Zeffy in the next step.</p>
      <form onSubmit={createOffer} className="flex flex-col gap-2">
        <label>
          Offer name
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          Price in cents
          <input value={price} onChange={(event) => setPrice(event.target.value)} />
        </label>
        <label>
          Quantity
          <input value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </label>
        <button type="submit">Add offer</button>
      </form>
      {message ? <p>{message}</p> : null}
    </main>
  );
}
