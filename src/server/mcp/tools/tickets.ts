import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { toolResult } from "@/server/mcp/tool-result";
import { PAYMENT_PURPOSES } from "@/server/payments/zeffy";
import type { ServiceDeps } from "@/server/service-deps";

export function registerTicketTools(
  server: McpServer,
  actor: Actor,
  { tickets, seating, payments }: ServiceDeps,
  { appUrl }: { appUrl: string },
) {
  server.registerTool(
    "ticket_offer_create",
    {
      title: "Create a ticket offer",
      description: "Create a ticket offer for a production. Does not accept a tenant id.",
      inputSchema: z.object({ licenseId: z.string(), name: z.string(), priceCents: z.number().int(), quantity: z.number().int() }),
    },
    async ({ licenseId, name, priceCents, quantity }) => {
      const offer = await tickets.createOffer(actor, licenseId, { name, priceCents, quantity });
      return toolResult({ offer });
    },
  );

  server.registerTool(
    "ticket_order_create",
    {
      title: "Start a ticket order",
      description: "Start an unpaid ticket order. Does not accept a tenant id or a card.",
      inputSchema: z.object({ licenseId: z.string(), offerId: z.string(), quantity: z.number().int(), referralCode: z.string().optional(), discountCode: z.string().optional() }),
    },
    async ({ licenseId, offerId, quantity, referralCode, discountCode }) => {
      const order = await tickets.createOrder(actor, licenseId, { offerId, quantity, referralCode, discountCode });
      return toolResult({ order });
    },
  );

  server.registerTool(
    "ticket_leaderboard",
    {
      title: "Ticket seller leaderboard",
      description: "List paid ticket counts by referral code. Does not accept a tenant id.",
      inputSchema: z.object({ licenseId: z.string() }),
    },
    async ({ licenseId }) => {
      const leaderboard = await tickets.leaderboard(actor, licenseId);
      return toolResult({ leaderboard });
    },
  );

  server.registerTool(
    "chart_add_seats",
    {
      title: "Add seats to a chart",
      description: "Add uniquely labeled seats to a production chart. Does not accept a tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        chartId: z.string(),
        seats: z.array(z.object({ section: z.string().optional(), row: z.string().optional(), label: z.string() })),
      }),
    },
    async ({ licenseId, chartId, seats }) => {
      const added = await seating.addSeats(actor, licenseId, chartId, seats);
      return toolResult({ seats: added });
    },
  );

  server.registerTool(
    "ticket_assign",
    {
      title: "Assign a ticket",
      description: "Name the person who will use a ticket. Does not accept a tenant id.",
      inputSchema: z.object({ ticketId: z.string(), name: z.string(), email: z.string().optional() }),
    },
    async ({ ticketId, name, email }) => {
      const assignment = await seating.assignTicket(actor, ticketId, { name, email });
      return toolResult({ assignment });
    },
  );

  server.registerTool(
    "ticket_check_in",
    {
      title: "Check in a ticket",
      description: "Check in one ticket or a whole order from a token. Does not accept a tenant id.",
      inputSchema: z.object({ token: z.string(), mode: z.enum(["ticket", "group"]) }),
    },
    async ({ token, mode }) => {
      const checkIn = await seating.checkIn(actor, token, mode);
      return toolResult({ checkIn });
    },
  );

  server.registerTool(
    "payment_start_checkout",
    {
      title: "Start a Zeffy checkout",
      description: "Start checkout for the caller's own contribution, ticket order, or license fee. Does not accept a tenant id or a card.",
      inputSchema: z.object({ purpose: z.enum(PAYMENT_PURPOSES), localId: z.string() }),
    },
    async ({ purpose, localId }) => {
      const checkout = await payments.startCheckout(actor, purpose, localId, appUrl);
      return toolResult({ checkout });
    },
  );

  server.registerTool(
    "payment_confirm",
    {
      title: "Confirm a Zeffy payment",
      description: "Staff confirm a Zeffy reference when the amount matches. Does not accept a tenant id or a card.",
      inputSchema: z.object({ reference: z.string(), amountCents: z.number().int() }),
    },
    async ({ reference, amountCents }) => {
      const payment = await payments.confirmAsStaff(actor, reference, amountCents);
      return toolResult({ payment });
    },
  );
}
