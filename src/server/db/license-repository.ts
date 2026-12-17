import { catalogCards } from "@/server/catalog/catalog-service";
import { catalogRepository } from "@/server/db/catalog-repository";
import { getPrisma } from "@/server/db/client";
import { withScope } from "@/server/db/scoped";
import { versionRepository } from "@/server/db/version-repository";
import { renderProduction, type LicenseRecord, type LicenseRepository, type LicenseStatus } from "@/server/license/license-service";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { Head } from "@/server/script/version-service";
import { createId } from "@/server/ids";
import { number, text } from "@/server/db/row";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

function tags(value: unknown) {
  return Array.isArray(value) ? value.filter((tag): tag is string => typeof tag === "string") : [];
}

function statusOf(value: unknown): LicenseStatus {
  return value === "awaiting_payment" || value === "void" ? value : "accepted";
}

type Row = Record<string, unknown>;

type Writer = {
  $executeRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
  labLicense: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodAct: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodScene: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodContent: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodSong: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodCharacter: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodEnsemble: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodLocation: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodCredit: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodNote: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodAsset: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodSceneCharacter: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodSceneEnsemble: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodSceneLocation: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodSongCharacter: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
  prodSongEnsemble: { create: (args: { data: Record<string, unknown> }) => Promise<unknown> };
};

function owned(tenantId: string, licenseId: string, sourceId: string) {
  return { id: createId("prod"), tenantId, licenseId, sourceId };
}

async function copyTree(db: Writer, license: LicenseRecord, head: Head) {
  const tenantId = license.producerTenantId;
  const licenseId = license.id;
  for (const act of head.acts) {
    await db.prodAct.create({ data: { ...owned(tenantId, licenseId, act.id), title: act.title, position: act.position } });
  }
  for (const scene of head.scenes) {
    await db.prodScene.create({
      data: { ...owned(tenantId, licenseId, scene.id), actSourceId: scene.actId, title: scene.title, position: scene.position },
    });
  }
  for (const line of head.contents) {
    await db.prodContent.create({
      data: {
        ...owned(tenantId, licenseId, line.id),
        sceneSourceId: line.sceneId,
        kind: line.kind,
        body: line.body,
        position: line.position,
        songSourceId: line.songId,
      },
    });
  }
  for (const song of head.songs) {
    await db.prodSong.create({
      data: { ...owned(tenantId, licenseId, song.id), sceneSourceId: song.sceneId, title: song.title, description: song.description },
    });
  }
  for (const character of head.characters) {
    await db.prodCharacter.create({
      data: { ...owned(tenantId, licenseId, character.id), name: character.name, description: character.description },
    });
  }
  for (const ensemble of head.ensembles) {
    await db.prodEnsemble.create({
      data: { ...owned(tenantId, licenseId, ensemble.id), name: ensemble.name, description: ensemble.description },
    });
  }
  for (const location of head.locations) {
    await db.prodLocation.create({
      data: { ...owned(tenantId, licenseId, location.id), name: location.name, description: location.description },
    });
  }
  for (const credit of head.credits) {
    await db.prodCredit.create({
      data: {
        ...owned(tenantId, licenseId, credit.id),
        kind: credit.kind,
        name: credit.name,
        userId: credit.userId,
        detail: credit.detail,
        position: credit.position,
      },
    });
  }
  for (const note of head.notes) {
    await db.prodNote.create({
      data: {
        ...owned(tenantId, licenseId, note.id),
        targetType: note.targetType,
        targetId: note.targetId,
        body: note.body,
        authorUserId: note.authorUserId,
      },
    });
  }
  for (const asset of head.assets) {
    await db.prodAsset.create({
      data: {
        ...owned(tenantId, licenseId, asset.id),
        label: asset.label,
        tags: asset.tags,
        pathname: asset.pathname,
        contentType: asset.contentType,
        size: asset.size,
        authorship: asset.authorship,
        uploadedBy: asset.uploadedBy,
      },
    });
  }
  for (const link of head.sceneCharacters) {
    await db.prodSceneCharacter.create({
      data: { ...owned(tenantId, licenseId, link.id), sceneSourceId: link.sceneId, characterSourceId: link.characterId },
    });
  }
  for (const link of head.sceneEnsembles) {
    await db.prodSceneEnsemble.create({
      data: { ...owned(tenantId, licenseId, link.id), sceneSourceId: link.sceneId, ensembleSourceId: link.ensembleId },
    });
  }
  for (const link of head.sceneLocations) {
    await db.prodSceneLocation.create({
      data: { ...owned(tenantId, licenseId, link.id), sceneSourceId: link.sceneId, locationSourceId: link.locationId },
    });
  }
  for (const link of head.songCharacters) {
    await db.prodSongCharacter.create({
      data: { ...owned(tenantId, licenseId, link.id), songSourceId: link.songId, characterSourceId: link.characterId },
    });
  }
  for (const link of head.songEnsembles) {
    await db.prodSongEnsemble.create({
      data: { ...owned(tenantId, licenseId, link.id), songSourceId: link.songId, ensembleSourceId: link.ensembleId },
    });
  }
}

export async function copyLicenseIfMissing(
  db: Writer & { prodScene: Writer["prodScene"] & { findFirst: (args: { where: Record<string, unknown> }) => Promise<unknown> } },
  license: Pick<LicenseRecord, "id" | "producerTenantId">,
  head: Head,
) {
  await db.$executeRaw`SELECT set_config('app.tenant_id', ${license.producerTenantId}, true)`;
  const existing = await db.prodScene.findFirst({ where: { licenseId: license.id } });
  if (existing) return false;
  await copyTree(db, license as LicenseRecord, head);
  return true;
}

async function present(row: Row): Promise<LicenseRecord> {
  const project = await withScope(platform, async (db) => db.labProject.findFirst({ where: { id: text(row.projectId) } }));
  const company = await withScope({ type: "tenant", tenantId: text(row.producerTenantId) }, async (db) => db.tenant.findFirst());
  return {
    id: text(row.id),
    producerTenantId: text(row.producerTenantId),
    projectId: text(row.projectId),
    versionId: text(row.versionId),
    termsId: text(row.termsId),
    acceptedBy: text(row.acceptedBy),
    amountCents: number(row.amountCents),
    status: statusOf(row.status),
    title: text(project?.title),
    companyName: text(company?.name),
  };
}

export function licenseRepository(): LicenseRepository {
  return {
    async show(slug) {
      const snapshot = await catalogRepository().catalog();
      const card = catalogCards(snapshot).find((item) => item.slug === slug);
      const project = snapshot.projects.find((item) => item.slug === slug);
      const terms = snapshot.terms.find((item) => item.versionId === card?.versionId);
      if (!card || !project || !terms || (project.catalogStatus !== "beta" && project.catalogStatus !== "final")) return null;
      return {
        projectId: project.id,
        versionId: card.versionId,
        termsId: terms.id,
        title: card.title,
        catalogStatus: project.catalogStatus,
        kind: terms.kind,
        publicAvailable: project.publicAvailable,
        ownerConfirmed: terms.ownerConfirmed,
        pmConfirmed: terms.pmConfirmed,
        licensePriceCents: terms.licensePriceCents,
        maxProductions: terms.maxProductions,
      };
    },
    async countLicenses(versionId) {
      const rows = await withScope(platform, async (db) => db.labLicense.findMany({ where: { versionId } }));
      return rows.filter((row) => row.status !== "void").length;
    },
    async snap(versionId) {
      return (await versionRepository().read(versionId))?.head ?? null;
    },
    async membership(tenantId, userId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.membership.findFirst({ where: { userId } }));
      return row ? { role: text(row.role) } : null;
    },
    async tenantKind(tenantId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.tenant.findFirst());
      const kind = text(row?.kind);
      return kind === "platform" || kind === "producer" ? kind : null;
    },
    async createProducer(input) {
      await withScope({ type: "provision", tenantId: input.id }, async (db) => {
        await db.tenant.create({
          data: { id: input.id, slug: input.slug, name: input.name, description: "", kind: "producer" },
        });
      });
      await withScope({ type: "tenant", tenantId: input.id }, async (db) => {
        await db.membership.create({
          data: { id: createId("member"), tenantId: input.id, userId: input.ownerId, role: "owner" },
        });
        await db.roleAssignment.create({
          data: { id: createId("role"), tenantId: input.id, userId: input.ownerId, role: "owner", organizationId: null },
        });
      });
    },
    async setActiveTenant(userId, tenantId) {
      await withScope({ type: "user", userId }, async (db) => {
        const profile = await db.userProfile.findFirst();
        if (!profile) {
          await db.userProfile.create({ data: { userId, displayName: "", activeTenantId: tenantId } });
          return;
        }
        await db.userProfile.updateMany({ where: {}, data: { activeTenantId: tenantId } });
      });
    },
    async save(license, snap) {
      await getPrisma().$transaction(async (tx) => {
        const db = tx as unknown as Writer;
        await db.$executeRaw`SELECT set_config('app.tenant_id', ${PLATFORM_TENANT_ID}, true)`;
        await db.labLicense.create({
          data: {
            id: license.id,
            tenantId: PLATFORM_TENANT_ID,
            producerTenantId: license.producerTenantId,
            projectId: license.projectId,
            versionId: license.versionId,
            termsId: license.termsId,
            acceptedBy: license.acceptedBy,
            amountCents: license.amountCents,
            status: license.status,
          },
        });
        if (!snap) return;
        await db.$executeRaw`SELECT set_config('app.tenant_id', ${license.producerTenantId}, true)`;
        await copyTree(db, license, snap);
      }, { maxWait: 15_000, timeout: 30_000 });
    },
    async license(id) {
      const row = await withScope(platform, async (db) => db.labLicense.findFirst({ where: { id } }));
      return row ? present(row) : null;
    },
    async licensesFor(producerTenantId) {
      const rows = await withScope(platform, async (db) => db.labLicense.findMany({ where: { producerTenantId } }));
      return Promise.all(rows.map((row) => present(row)));
    },
    async production(licenseId, producerTenantId) {
      const script = await withScope({ type: "tenant", tenantId: producerTenantId }, async (db) => {
        const where = { licenseId };
        const [acts, scenes, contents, songs, characters, ensembles, locations, credits, notes, assets, sceneCharacters, sceneEnsembles, sceneLocations, songCharacters, songEnsembles] = await Promise.all([
          db.prodAct.findMany({ where }),
          db.prodScene.findMany({ where }),
          db.prodContent.findMany({ where }),
          db.prodSong.findMany({ where }),
          db.prodCharacter.findMany({ where }),
          db.prodEnsemble.findMany({ where }),
          db.prodLocation.findMany({ where }),
          db.prodCredit.findMany({ where }),
          db.prodNote.findMany({ where }),
          db.prodAsset.findMany({ where }),
          db.prodSceneCharacter.findMany({ where }),
          db.prodSceneEnsemble.findMany({ where }),
          db.prodSceneLocation.findMany({ where }),
          db.prodSongCharacter.findMany({ where }),
          db.prodSongEnsemble.findMany({ where }),
        ]);
        if (acts.length + scenes.length + characters.length === 0) return null;
        const head: Head = {
          acts: acts.map((row) => ({ id: text(row.sourceId), title: text(row.title), position: number(row.position) })),
          scenes: scenes.map((row) => ({ id: text(row.sourceId), actId: text(row.actSourceId), title: text(row.title), position: number(row.position) })),
          contents: contents.map((row) => ({
            id: text(row.sourceId),
            sceneId: text(row.sceneSourceId),
            kind: text(row.kind),
            body: text(row.body),
            position: number(row.position),
            songId: text(row.songSourceId) || null,
          })),
          songs: songs.map((row) => ({ id: text(row.sourceId), sceneId: text(row.sceneSourceId), title: text(row.title), description: text(row.description) })),
          characters: characters.map((row) => ({ id: text(row.sourceId), name: text(row.name), description: text(row.description) })),
          ensembles: ensembles.map((row) => ({ id: text(row.sourceId), name: text(row.name), description: text(row.description) })),
          locations: locations.map((row) => ({ id: text(row.sourceId), name: text(row.name), description: text(row.description) })),
          credits: credits.map((row) => ({
            id: text(row.sourceId),
            kind: text(row.kind),
            name: text(row.name),
            userId: text(row.userId) || null,
            detail: text(row.detail),
            position: number(row.position),
          })),
          notes: notes.map((row) => ({
            id: text(row.sourceId),
            targetType: text(row.targetType),
            targetId: text(row.targetId),
            body: text(row.body),
            authorUserId: text(row.authorUserId),
          })),
          assets: assets.map((row) => ({
            id: text(row.id),
            label: text(row.label),
            tags: tags(row.tags),
            pathname: text(row.pathname),
            contentType: text(row.contentType),
            size: number(row.size),
            authorship: text(row.authorship),
            uploadedBy: text(row.uploadedBy),
          })),
          sceneCharacters: sceneCharacters.map((row) => ({ id: text(row.sourceId), sceneId: text(row.sceneSourceId), characterId: text(row.characterSourceId) })),
          sceneEnsembles: sceneEnsembles.map((row) => ({ id: text(row.sourceId), sceneId: text(row.sceneSourceId), ensembleId: text(row.ensembleSourceId) })),
          sceneLocations: sceneLocations.map((row) => ({ id: text(row.sourceId), sceneId: text(row.sceneSourceId), locationId: text(row.locationSourceId) })),
          songCharacters: songCharacters.map((row) => ({ id: text(row.sourceId), songId: text(row.songSourceId), characterId: text(row.characterSourceId) })),
          songEnsembles: songEnsembles.map((row) => ({ id: text(row.sourceId), songId: text(row.songSourceId), ensembleId: text(row.ensembleSourceId) })),
        };
        return {
          head,
          sceneIds: new Map(scenes.map((row) => [text(row.sourceId), text(row.id)])),
          songs: songs.map((row) => ({ id: text(row.id), title: text(row.title) })),
        };
      });
      if (!script) return null;
      const record = await withScope(platform, async (db) => db.labLicense.findFirst({ where: { id: licenseId } }));
      const project = record ? await withScope(platform, async (db) => db.labProject.findFirst({ where: { id: text(record.projectId) } })) : null;
      const rendered = renderProduction(licenseId, text(project?.title), script.head);
      for (const act of rendered.acts) {
        for (const scene of act.scenes) {
          scene.id = script.sceneIds.get(scene.id) ?? scene.id;
        }
      }
      return { ...rendered, songs: script.songs };
    },
    async markVoid(id) {
      await withScope(platform, async (db) => {
        await db.labLicense.updateMany({ where: { id }, data: { status: "void" } });
      });
    },
  };
}
