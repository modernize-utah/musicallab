import { Hono } from "hono";
import { z } from "zod";
import type { SeatingService } from "@/server/tickets/seating-service";
import { type ApiEnv } from "@/server/api/hono-helpers";

const seat = z.object({ section: z.string().optional(), row: z.string().optional(), label: z.string() });

export function registerSeatingRoutes(app: Hono<ApiEnv>, seating: SeatingService) {
  app.post("/productions/:licenseId/charts", async (c) => {
    const parsed = z.object({ name: z.string(), seats: z.array(seat).default([]) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const chart = await seating.createChart(c.get("actor"), c.req.param("licenseId"), parsed.data.name);
    if (!chart) return c.json({ error: "Production was not found" }, 404);
    const seats = parsed.data.seats.length ? await seating.addSeats(c.get("actor"), c.req.param("licenseId"), chart.id, parsed.data.seats) : [];
    return c.json({ chart, seats }, 201);
  });

  app.post("/charts/:chartId/seats", async (c) => {
    const parsed = z.object({ licenseId: z.string(), seats: z.array(seat) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const seats = await seating.addSeats(c.get("actor"), parsed.data.licenseId, c.req.param("chartId"), parsed.data.seats);
    return seats ? c.json({ seats }, 201) : c.json({ error: "Production was not found" }, 404);
  });

  app.post("/tickets/:ticketId/assignee", async (c) => {
    const parsed = z.object({ name: z.string(), email: z.string().optional() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const assigned = await seating.assignTicket(c.get("actor"), c.req.param("ticketId"), parsed.data);
    return assigned ? c.json(assigned) : c.json({ error: "Ticket was not found" }, 404);
  });

  app.post("/check-in", async (c) => {
    const parsed = z.object({ token: z.string(), mode: z.enum(["ticket", "group"]) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const result = await seating.checkIn(c.get("actor"), parsed.data.token, parsed.data.mode);
    return result ? c.json(result) : c.json({ error: "Ticket was not found" }, 404);
  });
}
