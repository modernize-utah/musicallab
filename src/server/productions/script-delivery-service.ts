import type { Actor } from "@/server/auth/actor";
import { pdfFilename, renderScenePdf, renderScriptPdf, type PdfScene } from "@/server/productions/script-pdf";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { createId } from "@/server/ids";

export type OrderStatus = "requested" | "sent" | "cancelled";

export type DeliveryLicense = {
  id: string;
  producerTenantId: string;
  status: "accepted" | "awaiting_payment" | "void";
  unitPriceCents: number;
  title: string;
};

export type DeliveredScene = PdfScene & {
  id: string;
  previousId: string | null;
  nextId: string | null;
  previousTitle: string | null;
  nextTitle: string | null;
  showTitle: string;
};

export type ScriptOrder = {
  id: string;
  licenseId: string;
  quantity: number;
  unitPriceCents: number;
  recipientName: string;
  address: string;
  status: OrderStatus;
  vendor: string | null;
  createdBy: string;
};

export type ScriptDeliveryRepository = {
  license(id: string): Promise<DeliveryLicense | null>;
  membership(tenantId: string, userId: string): Promise<{ role: string } | null>;
  scenes(licenseId: string, producerTenantId: string): Promise<DeliveredScene[]>;
  orders(licenseId: string, producerTenantId: string): Promise<ScriptOrder[]>;
  insertOrder(producerTenantId: string, order: ScriptOrder): Promise<void>;
  markCancelled(producerTenantId: string, orderId: string): Promise<void>;
};

export type ScriptDeliveryService = {
  readScene(actor: Actor, licenseId: string, sceneId: string): Promise<DeliveredScene | null>;
  renderScenePdf(actor: Actor, licenseId: string, sceneId: string): Promise<{ filename: string; bytes: Uint8Array } | null>;
  renderScriptPdf(actor: Actor, licenseId: string): Promise<{ filename: string; bytes: Uint8Array } | null>;
  previewOrder(actor: Actor, licenseId: string): Promise<{ unitPriceCents: number; canOrder: boolean } | null>;
  orderScripts(
    actor: Actor,
    licenseId: string,
    input: { quantity?: number; recipientName?: string; address?: string; unitPriceCents?: number; vendor?: string | null },
  ): Promise<ScriptOrder | null>;
  cancelOrder(actor: Actor, licenseId: string, orderId: string): Promise<ScriptOrder | null>;
};

const ADMIN_ROLES = new Set(["owner", "producer_admin"]);

function linked(scenes: DeliveredScene[], showTitle: string): DeliveredScene[] {
  return scenes.map((scene, index) => ({
    ...scene,
    showTitle,
    previousId: scenes[index - 1]?.id ?? null,
    nextId: scenes[index + 1]?.id ?? null,
    previousTitle: scenes[index - 1]?.title ?? null,
    nextTitle: scenes[index + 1]?.title ?? null,
  }));
}

export function createScriptDeliveryService(
  repository: ScriptDeliveryRepository,
  isStaff: (actor: Actor) => Promise<boolean>,
): ScriptDeliveryService {
  async function readable(actor: Actor, licenseId: string) {
    const license = await repository.license(licenseId);
    if (!license || license.status !== "accepted") return null;
    if (await isStaff(actor)) return license;
    if (!actor.userId || actor.tenantId !== license.producerTenantId) return null;
    const membership = await repository.membership(license.producerTenantId, actor.userId);
    return membership ? license : null;
  }

  async function role(actor: Actor, license: DeliveryLicense) {
    if (!actor.userId) return null;
    return (await repository.membership(license.producerTenantId, actor.userId))?.role ?? null;
  }

  async function scenesFor(license: DeliveryLicense) {
    const scenes = await repository.scenes(license.id, license.producerTenantId);
    return linked(scenes, license.title);
  }

  return {
    async readScene(actor, licenseId, sceneId) {
      const license = await readable(actor, licenseId);
      if (!license) return null;
      return (await scenesFor(license)).find((scene) => scene.id === sceneId) ?? null;
    },
    async renderScenePdf(actor, licenseId, sceneId) {
      const scene = await this.readScene(actor, licenseId, sceneId);
      if (!scene) return null;
      return { filename: pdfFilename(scene.title), bytes: await renderScenePdf(scene.showTitle, scene) };
    },
    async renderScriptPdf(actor, licenseId) {
      const license = await readable(actor, licenseId);
      if (!license) return null;
      const scenes = await scenesFor(license);
      return { filename: pdfFilename(license.title), bytes: await renderScriptPdf(license.title, scenes) };
    },
    async previewOrder(actor, licenseId) {
      const license = await readable(actor, licenseId);
      if (!license) return null;
      const memberRole = await role(actor, license);
      return { unitPriceCents: license.unitPriceCents, canOrder: ADMIN_ROLES.has(memberRole ?? "") };
    },
    async orderScripts(actor, licenseId, input) {
      const license = await readable(actor, licenseId);
      if (!license || !actor.userId) return null;
      const memberRole = await role(actor, license);
      if (!ADMIN_ROLES.has(memberRole ?? "")) throw new TenantScopeError("Only a company admin can order scripts");
      const quantity = input.quantity;
      if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1) {
        throw new ValidationError("Name a quantity of at least 1");
      }
      const recipientName = (input.recipientName ?? "").trim();
      const address = (input.address ?? "").trim();
      if (!recipientName) throw new ValidationError("Name the recipient");
      if (!address) throw new ValidationError("Name the delivery address");
      const order: ScriptOrder = {
        id: createId("order"),
        licenseId,
        quantity,
        unitPriceCents: license.unitPriceCents,
        recipientName,
        address,
        status: "requested",
        vendor: null,
        createdBy: actor.userId,
      };
      await repository.insertOrder(license.producerTenantId, order);
      return order;
    },
    async cancelOrder(actor, licenseId, orderId) {
      const license = await readable(actor, licenseId);
      if (!license || !actor.userId) return null;
      const order = (await repository.orders(licenseId, license.producerTenantId)).find((row) => row.id === orderId);
      if (!order) return null;
      if (order.status !== "requested") throw new ValidationError("Only a requested order can be cancelled");
      const memberRole = await role(actor, license);
      if (order.createdBy !== actor.userId && !ADMIN_ROLES.has(memberRole ?? "")) {
        throw new TenantScopeError("You cannot cancel this order");
      }
      await repository.markCancelled(license.producerTenantId, orderId);
      return { ...order, status: "cancelled" };
    },
  };
}
