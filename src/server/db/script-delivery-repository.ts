import { interpolateScript } from "@/lib/script-text";
import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { DeliveredScene, ScriptDeliveryRepository, ScriptOrder } from "@/server/productions/script-delivery-service";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function number(value: unknown) {
  return typeof value === "number" ? value : 0;
}

function statusOf(value: unknown): ScriptOrder["status"] {
  return value === "sent" || value === "cancelled" ? value : "requested";
}

export function scriptDeliveryRepository(): ScriptDeliveryRepository {
  return {
    async license(id) {
      return withScope(platform, async (db) => {
        const row = await db.labLicense.findFirst({ where: { id } });
        if (!row) return null;
        const terms = await db.labTerms.findFirst({ where: { id: text(row.termsId) } });
        const project = await db.labProject.findFirst({ where: { id: text(row.projectId) } });
        const licenseStatus = text(row.status);
        return {
          id: text(row.id),
          producerTenantId: text(row.producerTenantId),
          status: licenseStatus === "awaiting_payment" || licenseStatus === "void" ? licenseStatus : "accepted",
          unitPriceCents: number(terms?.licensePriceCents),
          title: text(project?.title),
        };
      });
    },
    async membership(tenantId, userId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.membership.findFirst({ where: { userId } }));
      return row ? { role: text(row.role) } : null;
    },
    async scenes(licenseId, producerTenantId) {
      return withScope({ type: "tenant", tenantId: producerTenantId }, async (db) => {
        const where = { licenseId };
        const [acts, scenes, contents, characters, locations, notes, sceneCharacters, sceneLocations] = await Promise.all([
          db.prodAct.findMany({ where }),
          db.prodScene.findMany({ where }),
          db.prodContent.findMany({ where }),
          db.prodCharacter.findMany({ where }),
          db.prodLocation.findMany({ where }),
          db.prodNote.findMany({ where }),
          db.prodSceneCharacter.findMany({ where }),
          db.prodSceneLocation.findMany({ where }),
        ]);
        const names = {
          characters: Object.fromEntries(characters.map((row) => [text(row.sourceId), text(row.name)])),
          ensembles: {},
        };
        const locationName = new Map(locations.map((row) => [text(row.sourceId), text(row.name)]));
        const orderedActs = [...acts].sort((left, right) => number(left.position) - number(right.position));
        const delivered: DeliveredScene[] = [];
        for (const act of orderedActs) {
          const actScenes = scenes
            .filter((scene) => text(scene.actSourceId) === text(act.sourceId))
            .sort((left, right) => number(left.position) - number(right.position));
          for (const scene of actScenes) {
            const sourceId = text(scene.sourceId);
            delivered.push({
              id: text(scene.id),
              title: text(scene.title),
              actTitle: text(act.title),
              previousId: null,
              nextId: null,
              showTitle: "",
              locations: sceneLocations
                .filter((link) => text(link.sceneSourceId) === sourceId)
                .map((link) => locationName.get(text(link.locationSourceId)) ?? "")
                .filter(Boolean),
              characters: sceneCharacters
                .filter((link) => text(link.sceneSourceId) === sourceId)
                .map((link) => names.characters[text(link.characterSourceId)] ?? "")
                .filter(Boolean),
              lines: contents
                .filter((line) => text(line.sceneSourceId) === sourceId)
                .sort((left, right) => number(left.position) - number(right.position))
                .map((line) => interpolateScript(text(line.body), names)),
              notes: notes
                .filter((note) => text(note.targetType) === "scene" && text(note.targetId) === sourceId)
                .map((note) => text(note.body)),
            });
          }
        }
        return delivered;
      });
    },
    async orders(licenseId, producerTenantId) {
      const rows = await withScope({ type: "tenant", tenantId: producerTenantId }, async (db) =>
        db.prodScriptOrder.findMany({ where: { licenseId } }),
      );
      return rows.map((row) => ({
        id: text(row.id),
        licenseId: text(row.licenseId),
        quantity: number(row.quantity),
        unitPriceCents: number(row.unitPriceCents),
        recipientName: text(row.recipientName),
        address: text(row.address),
        status: statusOf(row.status),
        vendor: text(row.vendor) || null,
        createdBy: text(row.createdBy),
      }));
    },
    async insertOrder(producerTenantId, order) {
      await withScope({ type: "tenant", tenantId: producerTenantId }, async (db) => {
        await db.prodScriptOrder.create({
          data: {
            id: order.id,
            tenantId: producerTenantId,
            licenseId: order.licenseId,
            quantity: order.quantity,
            unitPriceCents: order.unitPriceCents,
            recipientName: order.recipientName,
            address: order.address,
            status: order.status,
            vendor: order.vendor,
            createdBy: order.createdBy,
          },
        });
      });
    },
    async markCancelled(producerTenantId, orderId) {
      await withScope({ type: "tenant", tenantId: producerTenantId }, async (db) => {
        await db.prodScriptOrder.updateMany({ where: { id: orderId }, data: { status: "cancelled" } });
      });
    },
  };
}
