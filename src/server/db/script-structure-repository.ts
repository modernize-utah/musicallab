import { createId, withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { Act, Content, ContentKind, NamedRef, Presence, Scene, ScriptRepository } from "@/server/script/script-service";

const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function positionOf(value: unknown) {
  return typeof value === "number" ? value : 0;
}

function actOf(row: Record<string, unknown>): Act {
  return { id: text(row.id), projectId: text(row.projectId), title: text(row.title), position: positionOf(row.position) };
}

function sceneOf(row: Record<string, unknown>): Scene {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    actId: text(row.actId),
    title: text(row.title),
    position: positionOf(row.position),
  };
}

function contentOf(row: Record<string, unknown>): Content {
  const kind = row.kind === "song" ? "song" : "dialog";
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    sceneId: text(row.sceneId),
    kind,
    body: text(row.body),
    position: positionOf(row.position),
    songId: text(row.songId) || null,
  };
}

function namedOf(row: Record<string, unknown>): NamedRef {
  return { id: text(row.id), name: text(row.name) };
}

async function titlesFor(sceneIds: string[]) {
  if (sceneIds.length === 0) return [];
  return withScope(scope, async (db) => {
    const rows = await db.labScene.findMany({ where: { id: { in: sceneIds } } });
    return rows.map((row) => text(row.title)).filter(Boolean);
  });
}

export function scriptStructureRepository(): ScriptRepository {
  return {
    async acts(projectId) {
      return withScope(scope, async (db) => (await db.labAct.findMany({ where: { projectId } })).map(actOf));
    },
    async act(id) {
      return withScope(scope, async (db) => {
        const row = await db.labAct.findFirst({ where: { id } });
        return row ? actOf(row) : null;
      });
    },
    async createAct(act) {
      await withScope(scope, async (db) => {
        await db.labAct.create({ data: { ...act, tenantId: PLATFORM_TENANT_ID } });
      });
    },
    async updateAct(act) {
      await withScope(scope, async (db) => {
        await db.labAct.updateMany({ where: { id: act.id }, data: { title: act.title, position: act.position } });
      });
    },
    async deleteAct(id) {
      await withScope(scope, async (db) => {
        await db.labAct.deleteMany({ where: { id } });
      });
    },
    async reorderActs(projectId, ids) {
      await withScope(scope, async (db) => {
        for (const [position, id] of ids.entries()) {
          await db.labAct.updateMany({ where: { id, projectId }, data: { position } });
        }
      });
    },
    async scenes(actId) {
      return withScope(scope, async (db) => (await db.labScene.findMany({ where: { actId } })).map(sceneOf));
    },
    async scene(id) {
      return withScope(scope, async (db) => {
        const row = await db.labScene.findFirst({ where: { id } });
        return row ? sceneOf(row) : null;
      });
    },
    async createScene(scene) {
      await withScope(scope, async (db) => {
        await db.labScene.create({ data: { ...scene, tenantId: PLATFORM_TENANT_ID } });
      });
    },
    async updateScene(scene) {
      await withScope(scope, async (db) => {
        await db.labScene.updateMany({ where: { id: scene.id }, data: { title: scene.title, position: scene.position } });
      });
    },
    async deleteScene(id) {
      await withScope(scope, async (db) => {
        await db.labNote.deleteMany({ where: { targetType: "scene", targetId: id } });
        await db.labSceneLocation.deleteMany({ where: { sceneId: id } });
        await db.labSceneCharacter.deleteMany({ where: { sceneId: id } });
        await db.labSceneEnsemble.deleteMany({ where: { sceneId: id } });
        await db.labScene.deleteMany({ where: { id } });
      });
    },
    async contents(sceneId) {
      return withScope(scope, async (db) => (await db.labContent.findMany({ where: { sceneId } })).map(contentOf));
    },
    async content(id) {
      return withScope(scope, async (db) => {
        const row = await db.labContent.findFirst({ where: { id } });
        return row ? contentOf(row) : null;
      });
    },
    async createContent(content) {
      await withScope(scope, async (db) => {
        await db.labContent.create({
          data: { ...content, kind: content.kind satisfies ContentKind, tenantId: PLATFORM_TENANT_ID },
        });
      });
    },
    async updateContent(content) {
      await withScope(scope, async (db) => {
        await db.labContent.updateMany({
          where: { id: content.id },
          data: { kind: content.kind, body: content.body, position: content.position, songId: content.songId },
        });
      });
    },
    async deleteContent(id) {
      await withScope(scope, async (db) => {
        await db.labContent.deleteMany({ where: { id } });
      });
    },
    async reorderContents(sceneId, ids) {
      await withScope(scope, async (db) => {
        for (const [position, id] of ids.entries()) {
          await db.labContent.updateMany({ where: { id, sceneId }, data: { position } });
        }
      });
    },
    async characters(projectId) {
      return withScope(scope, async (db) => (await db.labCharacter.findMany({ where: { projectId } })).map(namedOf));
    },
    async ensembles(projectId) {
      return withScope(scope, async (db) => (await db.labEnsemble.findMany({ where: { projectId } })).map(namedOf));
    },
    async locations(projectId) {
      return withScope(scope, async (db) => (await db.labLocation.findMany({ where: { projectId } })).map(namedOf));
    },
    async presence(sceneId) {
      return withScope(scope, async (db) => {
        const [characters, ensembles, locations] = await Promise.all([
          db.labSceneCharacter.findMany({ where: { sceneId } }),
          db.labSceneEnsemble.findMany({ where: { sceneId } }),
          db.labSceneLocation.findMany({ where: { sceneId } }),
        ]);
        return {
          characterIds: characters.map((row) => text(row.characterId)),
          ensembleIds: ensembles.map((row) => text(row.ensembleId)),
          locationIds: locations.map((row) => text(row.locationId)),
        };
      });
    },
    async replacePresence(sceneId, projectId, presence: Presence) {
      await withScope(scope, async (db) => {
        await db.labSceneCharacter.deleteMany({ where: { sceneId } });
        await db.labSceneEnsemble.deleteMany({ where: { sceneId } });
        await db.labSceneLocation.deleteMany({ where: { sceneId } });
        for (const characterId of presence.characterIds) {
          await db.labSceneCharacter.create({
            data: { id: createId("sch"), tenantId: PLATFORM_TENANT_ID, projectId, sceneId, characterId },
          });
        }
        for (const ensembleId of presence.ensembleIds) {
          await db.labSceneEnsemble.create({
            data: { id: createId("sen"), tenantId: PLATFORM_TENANT_ID, projectId, sceneId, ensembleId },
          });
        }
        for (const locationId of presence.locationIds) {
          await db.labSceneLocation.create({
            data: { id: createId("slo"), tenantId: PLATFORM_TENANT_ID, projectId, sceneId, locationId },
          });
        }
      });
    },
    async scenesCitingCharacter(characterId) {
      const token = `[[character:${characterId}]]`;
      const sceneIds = await withScope(scope, async (db) => {
        const [joins, contents] = await Promise.all([
          db.labSceneCharacter.findMany({ where: { characterId } }),
          db.labContent.findMany({ where: { body: { contains: token } } }),
        ]);
        return [...new Set([...joins.map((row) => text(row.sceneId)), ...contents.map((row) => text(row.sceneId))])];
      });
      return titlesFor(sceneIds);
    },
    async scenesCitingEnsemble(ensembleId) {
      const token = `[[ensemble:${ensembleId}]]`;
      const sceneIds = await withScope(scope, async (db) => {
        const [joins, contents] = await Promise.all([
          db.labSceneEnsemble.findMany({ where: { ensembleId } }),
          db.labContent.findMany({ where: { body: { contains: token } } }),
        ]);
        return [...new Set([...joins.map((row) => text(row.sceneId)), ...contents.map((row) => text(row.sceneId))])];
      });
      return titlesFor(sceneIds);
    },
  };
}
