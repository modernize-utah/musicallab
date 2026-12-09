import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { createTicketService } from "@/server/tickets/ticket-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };
type Tickets = ReturnType<typeof createTicketService>;

function caught(error: unknown) {
  if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
  if (error instanceof TenantScopeError) return Response.json({ error: error.message }, { status: 403 });
  throw error;
}

export function registerTicketRoutes(app: Hono<Env>, tickets: Tickets) {
  app.post("/productions/:licenseId/offers", async (c) => {
    const parsed = z.object({ name: z.string(), priceCents: z.number().int(), quantity: z.number().int(), eventId: z.string().nullable().optional() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const offer = await tickets.createOffer(c.get("actor"), c.req.param("licenseId"), parsed.data);
      return offer ? c.json({ offer }, 201) : c.json({ error: "Production was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/productions/:licenseId/referral-codes", async (c) => {
    const parsed = z.object({ userId: z.string(), code: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const code = await tickets.createReferralCode(c.get("actor"), c.req.param("licenseId"), parsed.data);
      return code ? c.json({ code }, 201) : c.json({ error: "Production was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/productions/:licenseId/discount-codes", async (c) => {
    const parsed = z.object({ code: z.string(), amountCents: z.number().int().nullable().optional(), percent: z.number().int().nullable().optional() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const code = await tickets.createDiscountCode(c.get("actor"), c.req.param("licenseId"), parsed.data);
      return code ? c.json({ code }, 201) : c.json({ error: "Production was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/productions/:licenseId/orders", async (c) => {
    const parsed = z.object({ offerId: z.string(), quantity: z.number().int(), referralCode: z.string().optional(), discountCode: z.string().optional() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const order = await tickets.createOrder(c.get("actor"), c.req.param("licenseId"), parsed.data);
      return order ? c.json({ order }, 201) : c.json({ error: "Production was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/orders/:orderId/cancel", async (c) => {
    try {
      const order = await tickets.cancel(c.get("actor"), c.req.param("orderId"));
      return order ? c.json({ order }) : c.json({ error: "Order was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/orders/:orderId/paid", async (c) => {
    const parsed = z.object({ reference: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const order = await tickets.recordPaid(c.get("actor"), c.req.param("orderId"), parsed.data.reference);
      return order ? c.json({ order }) : c.json({ error: "Order was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/productions/:licenseId/ticket-leaderboard", async (c) => {
    try {
      const rows = await tickets.leaderboard(c.get("actor"), c.req.param("licenseId"));
      return rows ? c.json({ leaderboard: rows }) : c.json({ error: "Production was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });
}
