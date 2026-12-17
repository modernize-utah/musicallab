import type { Actor } from "@/server/auth/actor";
import { assertDemoReady, paidCents } from "@/server/planning/campaign-service";
import { createPaymentService, type Payable, type PaymentReceipt, type PaymentRepository } from "@/server/payments/payment-service";
import type { ZeffyAdapter } from "@/server/payments/zeffy";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

const buyer: Actor = { tenantId: null, userId: "user_buyer", email: null, method: "session" };
const owner: Actor = { tenantId: "tenant_school", userId: "user_owner", email: null, method: "session" };
const staff: Actor = { tenantId: "tenant_musical_lab", userId: "user_staff", email: null, method: "session" };

function memory() {
  const rows: Payable[] = [];
  const events: PaymentReceipt[] = [];
  let copies = 0;
  const repository: PaymentRepository = {
    load: async (purpose, localId) => rows.find((row) => row.purpose === purpose && row.localId === localId) ?? null,
    findByReference: async (reference) => rows.find((row) => row.reference === reference) ?? null,
    saveReference: async (row, reference) => {
      row.reference = reference;
    },
    eventByReference: async (reference) => events.find((event) => event.reference === reference) ?? null,
    apply: async (row) => {
      const existing = events.find((event) => event.reference === row.reference);
      if (existing) return existing;
      if (row.purpose === "license_fee" && !row.scriptCopied) {
        row.scriptCopied = true;
        copies += 1;
      }
      row.status = "paid";
      const receipt: PaymentReceipt = {
        reference: row.reference,
        purpose: row.purpose,
        localId: row.localId,
        amountCents: row.amountCents,
        tenantId: row.tenantId,
      };
      events.push(receipt);
      return receipt;
    },
    listEvents: async (tenantId) => events.filter((event) => event.tenantId === tenantId),
    companyRole: async (tenantId, userId) => (tenantId === "tenant_school" && userId === "user_owner" ? "owner" : null),
  };
  const adapter: ZeffyAdapter = {
    configured: true,
    async createCheckout(input) {
      return { url: input.returnUrl, reference: `zeffy_${input.purpose}_${input.localId}` };
    },
    parseWebhook(payload) {
      return payload as ReturnType<ZeffyAdapter["parseWebhook"]>;
    },
  };
  const service = createPaymentService(repository, adapter, {
    isStaff: async (actor) => actor.userId === "user_staff",
    webhookSecret: "secret",
  });
  return { rows, events, copies: () => copies, service, repository };
}

describe("payments", () => {
  it("does not mark a payment paid when the amount differs", async () => {
    const { rows, events, service } = memory();
    rows.push({
      purpose: "ticket_order",
      localId: "order_1",
      tenantId: "tenant_school",
      payerUserId: "user_buyer",
      amountCents: 1800,
      status: "unpaid",
      reference: "",
    });
    const checkout = await service.startCheckout(buyer, "ticket_order", "order_1", "http://127.0.0.1:3000");
    await expect(service.confirm(checkout?.reference ?? "", 1)).rejects.toThrow("The amount does not match");
    expect(rows[0].status).toBe("unpaid");
    expect(events).toHaveLength(0);
  });

  it("ignores a second event with the same reference", async () => {
    const { rows, events, copies, service } = memory();
    rows.push({
      purpose: "license_fee",
      localId: "lic_1",
      tenantId: "tenant_musical_lab",
      payerUserId: "user_buyer",
      amountCents: 2500,
      status: "unpaid",
      reference: "",
      producerTenantId: "tenant_school",
      versionId: "ver_1",
    });
    const checkout = await service.startCheckout(buyer, "license_fee", "lic_1", "http://127.0.0.1:3000");
    const first = await service.confirm(checkout?.reference ?? "", 2500);
    const second = await service.confirm(checkout?.reference ?? "", 2500);
    expect(second).toEqual(first);
    expect(events).toHaveLength(1);
    expect(copies()).toBe(1);
  });

  it("copies a license once even when the copy already happened", async () => {
    const { rows, copies, service } = memory();
    rows.push({
      purpose: "license_fee",
      localId: "lic_2",
      tenantId: "tenant_musical_lab",
      payerUserId: "user_buyer",
      amountCents: 2500,
      status: "unpaid",
      reference: "zeffy_license_fee_lic_2",
      scriptCopied: true,
    });
    await service.confirm("zeffy_license_fee_lic_2", 2500);
    expect(copies()).toBe(0);
    expect(rows[0].status).toBe("paid");
  });

  it("increases the paid sum a campaign uses to open demo creation", async () => {
    const { rows, service } = memory();
    rows.push({
      purpose: "contribution",
      localId: "contrib_1",
      tenantId: "tenant_musical_lab",
      payerUserId: "user_buyer",
      amountCents: 2500,
      status: "unpaid",
      reference: "zeffy_contribution_contrib_1",
    });
    expect(paidCents(rows)).toBe(0);
    await service.confirm("zeffy_contribution_contrib_1", 2500);
    expect(paidCents(rows)).toBe(2500);
    expect(() => assertDemoReady({ providersConfirmed: true, paidCents: paidCents(rows), goalCents: 2500, funding: true })).not.toThrow();
  });

  it("marks a ticket order paid so check-in is allowed", async () => {
    const { rows, service } = memory();
    rows.push({
      purpose: "ticket_order",
      localId: "order_2",
      tenantId: "tenant_school",
      payerUserId: "user_buyer",
      amountCents: 1800,
      status: "unpaid",
      reference: "zeffy_ticket_order_order_2",
    });
    await service.confirmAsStaff(owner, "zeffy_ticket_order_order_2", 1800);
    expect(rows[0].status).toBe("paid");
  });

  it("refuses a buyer calling staff confirm", async () => {
    const { rows, service } = memory();
    rows.push({
      purpose: "ticket_order",
      localId: "order_3",
      tenantId: "tenant_school",
      payerUserId: "user_buyer",
      amountCents: 1800,
      status: "unpaid",
      reference: "zeffy_ticket_order_order_3",
    });
    await expect(service.confirmAsStaff(buyer, "zeffy_ticket_order_order_3", 1800)).rejects.toBeInstanceOf(TenantScopeError);
    expect(rows[0].status).toBe("unpaid");
  });

  it("hides another producer's ticket payment events", async () => {
    const { events, service } = memory();
    events.push(
      { reference: "zeffy_a", purpose: "ticket_order", localId: "order_a", amountCents: 1000, tenantId: "tenant_school" },
      { reference: "zeffy_b", purpose: "ticket_order", localId: "order_b", amountCents: 1000, tenantId: "tenant_other" },
    );
    const visible = await service.listEvents("tenant_school");
    expect(visible.map((event) => event.localId)).toEqual(["order_a"]);
    expect(JSON.stringify(visible)).not.toContain("tenant_other");
  });

  it("lets staff confirm and refuses checkout when Zeffy is not configured", async () => {
    const { rows, service } = memory();
    rows.push({
      purpose: "contribution",
      localId: "contrib_2",
      tenantId: "tenant_musical_lab",
      payerUserId: "user_buyer",
      amountCents: 500,
      status: "unpaid",
      reference: "zeffy_contribution_contrib_2",
    });
    await service.confirmAsStaff(staff, "zeffy_contribution_contrib_2", 500);
    expect(rows[0].status).toBe("paid");
    await expect(service.startCheckout(buyer, "contribution", "missing", "http://127.0.0.1:3000")).resolves.toBeNull();
    const closedBox = memory();
    const closed = createPaymentService(
      closedBox.repository,
      { configured: false, createCheckout: async () => { throw new ValidationError("Online checkout is unavailable."); }, parseWebhook: () => { throw new ValidationError("Zeffy webhook could not be read"); } },
      { isStaff: async () => false },
    );
    expect(closed.configured()).toBe(false);
    await expect(closed.startCheckout(buyer, "contribution", "contrib_2", "http://127.0.0.1:3000")).rejects.toThrow("Online checkout is unavailable.");
  });
});
