import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { ProgramFont, ProgramMode, ProgramRepository, StoredProgram } from "@/server/productions/program-service";
import { assertUserId } from "@/server/tenancy/tenant-id";
import { text } from "@/server/db/row";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
const SHOW = new Set(["opening", "performance", "closing"]);

function when(value: unknown) {
  if (value instanceof Date) return value.toISOString();
  return text(value);
}

function fontOf(value: string): ProgramFont {
  return value === "sans" || value === "mono" || value === "serif" ? value : "serif";
}

function modeOf(value: string): ProgramMode {
  return value === "upload" ? "upload" : "live";
}

function programFrom(row: Record<string, unknown>): StoredProgram {
  return {
    id: text(row.id),
    licenseId: text(row.licenseId),
    tenantId: text(row.tenantId),
    mode: modeOf(text(row.mode)),
    publicToken: text(row.publicToken),
    accent: text(row.accent),
    font: fontOf(text(row.font)),
    coverPathname: text(row.coverPathname),
    uploadPathname: text(row.uploadPathname),
  };
}

export function programRepository(): ProgramRepository {
  return {
    async license(licenseId) {
      const row = await withScope(platform, async (db) => db.labLicense.findFirst({ where: { id: licenseId } }));
      if (!row) return null;
      const project = await withScope(platform, async (db) => db.labProject.findFirst({ where: { id: text(row.projectId) } }));
      return { producerTenantId: text(row.producerTenantId), status: text(row.status), title: text(project?.title) || "Program" };
    },
    async role(tenantId, userId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.membership.findFirst({ where: { userId } }));
      return row ? text(row.role) : null;
    },
    async assignments(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodAssignment.findMany({ where: { licenseId } }));
      return rows.map((row) => ({ userId: text(row.userId), position: text(row.position) }));
    },
    async performances(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodEvent.findMany({ where: { licenseId } }));
      return rows
        .filter((row) => SHOW.has(text(row.kind)))
        .map((row) => ({
          kind: text(row.kind),
          title: text(row.title),
          startsAt: when(row.startsAt),
          endsAt: when(row.endsAt),
          location: text(row.location),
        }));
    },
    async sponsors(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodSponsor.findMany({ where: { licenseId } }));
      return rows
        .map((row) => ({ name: text(row.name), level: text(row.level), position: Number(row.position) || 0, logoPathname: text(row.logoPathname) }))
        .sort((a, b) => a.position - b.position);
    },
    async cast(tenantId, licenseId) {
      return withScope({ type: "tenant", tenantId }, async (db) => {
        const casts = await db.prodCast.findMany({ where: { licenseId } });
        const castIds = new Set(casts.map((row) => text(row.id)));
        const placements = (await db.prodPlacement.findMany()).filter((row) => castIds.has(text(row.castId)));
        const characters = await db.prodCharacter.findMany({ where: { licenseId } });
        const castName = new Map(casts.map((row) => [text(row.id), text(row.name)]));
        const characterName = new Map(characters.map((row) => [text(row.id), text(row.name)]));
        return placements.map((row) => ({
          characterName: characterName.get(text(row.characterId)) ?? "",
          displayName: "",
          understudy: row.understudy === true,
          castName: castName.get(text(row.castId)) ?? "",
          userId: text(row.userId),
          email: "",
          phone: "",
        }));
      });
    },
    async creators(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodCredit.findMany({ where: { licenseId } }));
      return rows
        .map((row) => ({
          kind: text(row.kind),
          name: text(row.name),
          detail: text(row.detail),
          position: Number(row.position) || 0,
          userId: typeof row.userId === "string" ? row.userId : null,
        }))
        .sort((a, b) => a.position - b.position);
    },
    async scenes(tenantId, licenseId) {
      return withScope({ type: "tenant", tenantId }, async (db) => {
        const scenes = await db.prodScene.findMany({ where: { licenseId } });
        const songs = await db.prodSong.findMany({ where: { licenseId } });
        return scenes
          .map((scene) => ({
            title: text(scene.title),
            position: Number(scene.position) || 0,
            songs: songs.filter((song) => text(song.sceneSourceId) === text(scene.sourceId)).map((song) => text(song.title)),
          }))
          .sort((a, b) => a.position - b.position);
      });
    },
    async displayName(userId) {
      try {
        assertUserId(userId);
      } catch {
        return "Cast member";
      }
      const row = await withScope({ type: "user", userId }, async (db) => db.userProfile.findFirst());
      const name = text(row?.displayName).trim();
      return name || "Cast member";
    },
    async program(tenantId, licenseId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.prodProgram.findFirst({ where: { licenseId } }));
      return row ? programFrom(row) : null;
    },
    async programByToken(token) {
      const row = await withScope({ type: "program", token }, async (db) => db.prodProgram.findFirst());
      return row ? programFrom(row) : null;
    },
    async saveProgram(program) {
      await withScope({ type: "tenant", tenantId: program.tenantId }, async (db) => {
        const existing = await db.prodProgram.findFirst({ where: { id: program.id } });
        const data = {
          mode: program.mode,
          publicToken: program.publicToken,
          accent: program.accent,
          font: program.font,
          coverPathname: program.coverPathname,
          uploadPathname: program.uploadPathname,
          updatedAt: new Date(),
        };
        if (existing) {
          await db.prodProgram.updateMany({ where: { id: program.id }, data });
          return;
        }
        await db.prodProgram.create({
          data: { id: program.id, tenantId: program.tenantId, licenseId: program.licenseId, ...data },
        });
      });
    },
    async addSponsor(tenantId, licenseId, sponsor) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodSponsor.create({
          data: {
            id: sponsor.id,
            tenantId,
            licenseId,
            name: sponsor.name,
            level: sponsor.level,
            logoPathname: sponsor.logoPathname,
            position: sponsor.position,
          },
        });
      });
    },
    async setSponsorLogo(tenantId, licenseId, sponsorId, pathname) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodSponsor.updateMany({ where: { id: sponsorId, licenseId }, data: { logoPathname: pathname } });
      });
    },
  };
}
