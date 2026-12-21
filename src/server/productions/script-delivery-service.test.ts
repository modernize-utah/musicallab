import type { Actor } from "@/server/auth/actor";
import {
  createScriptDeliveryService,
  type DeliveredScene,
  type DeliveryLicense,
  type ScriptDeliveryRepository,
  type ScriptOrder,
} from "@/server/productions/script-delivery-service";
import { pdfPlainText } from "@/server/productions/script-pdf";
import { TenantScopeError } from "@/server/tenancy/errors";

function actor(userId: string, tenantId: string | null): Actor {
  return { tenantId, userId, email: null, method: "session" };
}

function scene(id: string, title: string, lines: string[]): DeliveredScene {
  return {
    id,
    title,
    actTitle: "Act 1",
    previousId: null,
    nextId: null,
    previousTitle: null,
    nextTitle: null,
    locations: ["Dock"],
    characters: ["Marina"],
    lines,
    notes: ["Keep the harbor quiet."],
    showTitle: "Harbor",
  };
}

function harness(status: DeliveryLicense["status"] = "accepted", price = 0) {
  const orders: ScriptOrder[] = [];
  const roles = new Map<string, string>([
    ["tenant_a:user_owner", "owner"],
    ["tenant_a:user_member", "member"],
    ["tenant_b:user_other", "owner"],
  ]);
  const repository: ScriptDeliveryRepository = {
    async license(id) {
      if (id !== "lic_a") return null;
      return { id, producerTenantId: "tenant_a", status, unitPriceCents: price, title: "Harbor" };
    },
    async membership(tenantId, userId) {
      const role = roles.get(`${tenantId}:${userId}`);
      return role ? { role } : null;
    },
    async scenes() {
      return [
        scene("scene_open", "Opening", ["Hello Marina"]),
        scene("scene_close", "Closing", ["Goodbye"]),
      ];
    },
    async orders(licenseId) {
      return orders.filter((order) => order.licenseId === licenseId);
    },
    async insertOrder(_tenantId, order) {
      orders.push(order);
    },
    async markCancelled(_tenantId, orderId) {
      const order = orders.find((row) => row.id === orderId);
      if (order) order.status = "cancelled";
    },
  };
  const service = createScriptDeliveryService(repository, async (current) => current.userId === "user_staff");
  return { service, orders };
}

describe("script delivery", () => {
  it("stores the terms price and refuses a non-admin order", async () => {
    const { service, orders } = harness("accepted", 1800);
    await expect(
      service.orderScripts(actor("user_member", "tenant_a"), "lic_a", {
        quantity: 2,
        recipientName: "Harbor High",
        address: "1 Dock Street",
        unitPriceCents: 1,
      }),
    ).rejects.toBeInstanceOf(TenantScopeError);
    const order = await service.orderScripts(actor("user_owner", "tenant_a"), "lic_a", {
      quantity: 2,
      recipientName: "Harbor High",
      address: "1 Dock Street",
      unitPriceCents: 1,
      vendor: "printer",
    });
    expect(order?.unitPriceCents).toBe(1800);
    expect(order?.vendor).toBeNull();
    expect(order?.status).toBe("requested");
    expect(orders).toHaveLength(1);
  });

  it("hides a void license and isolates another producer", async () => {
    const { service } = harness("void", 0);
    expect(await service.readScene(actor("user_owner", "tenant_a"), "lic_a", "scene_open")).toBeNull();
    const open = harness("accepted", 0);
    expect(await open.service.readScene(actor("user_other", "tenant_b"), "lic_a", "scene_open")).toBeNull();
    const scene = await open.service.readScene(actor("user_member", "tenant_a"), "lic_a", "scene_open");
    expect(scene?.lines).toEqual(["Hello Marina"]);
    expect(scene?.nextId).toBe("scene_close");
    expect(scene?.nextTitle).toBe("Closing");
  });

  it("puts the interpolated name in the download and leaves the token out", async () => {
    const { service } = harness();
    const file = await service.renderScenePdf(actor("user_member", "tenant_a"), "lic_a", "scene_open");
    const text = pdfPlainText(file?.bytes ?? new Uint8Array());
    expect(text).toContain("Marina");
    expect(text).not.toContain("[[character:");
    expect(file?.filename).toBe("Opening.pdf");
  });
});
