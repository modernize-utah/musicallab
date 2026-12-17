import type { Profile, ProfileRepository } from "@/server/profile/profile-service";
import { withScope } from "@/server/db/scoped";
import { text } from "@/server/db/row";

function day(value: unknown) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return text(value).slice(0, 10) || null;
}

function profileFrom(row: Record<string, unknown>): Profile {
  return {
    userId: text(row.userId),
    displayName: text(row.displayName),
    birthDate: day(row.birthDate),
    phone: text(row.phone),
    emailOptIn: row.emailOptIn === true,
    smsOptIn: row.smsOptIn === true,
    activeTenantId: typeof row.activeTenantId === "string" ? row.activeTenantId : null,
  };
}

export function profileRepository(): ProfileRepository {
  return {
    async get(userId) {
      const row = await withScope({ type: "user", userId }, async (db) => db.userProfile.findFirst());
      return row ? profileFrom(row) : null;
    },
    async save(profile) {
      const data = {
        ...profile,
        birthDate: profile.birthDate ? new Date(`${profile.birthDate}T00:00:00.000Z`) : null,
      };
      const write = () =>
        withScope({ type: "user", userId: profile.userId }, async (db) => {
          const existing = await db.userProfile.findFirst();
          if (!existing) return db.userProfile.create({ data });
          await db.userProfile.updateMany({ where: {}, data });
          return db.userProfile.findFirst();
        });
      let saved: Record<string, unknown> | null;
      try {
        saved = await write();
      } catch (error) {
        const code = typeof error === "object" && error && "code" in error ? error.code : "";
        if (code !== "P2002") throw error;
        saved = await write();
      }
      return profileFrom(saved ?? profile);
    },
  };
}

export async function readPublicAsset(assetId: string) {
  const row = await withScope({ type: "asset", assetId }, async (db) => db.fileAsset.findFirst());
  if (!row) return null;
  return {
    id: text(row.id),
    tenantId: text(row.tenantId),
    pathname: text(row.pathname),
    contentType: text(row.contentType),
    size: typeof row.size === "number" ? row.size : 0,
    label: text(row.label),
    uploadedBy: text(row.uploadedBy),
  };
}
