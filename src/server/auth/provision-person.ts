import { platformRepository } from "@/server/db/platform-repository";
import { profileRepository } from "@/server/db/product-repository";
import { createPlatformService } from "@/server/platform/platform-service";

export async function provisionSignedInPerson(user: { id: string; name?: string | null }) {
  const profiles = profileRepository();
  const existing = await profiles.get(user.id);
  if (!existing) {
    await profiles.save({
      userId: user.id,
      displayName: user.name ?? "",
      birthDate: null,
      phone: "",
      emailOptIn: false,
      smsOptIn: false,
      activeTenantId: null,
    });
  }
  await createPlatformService(platformRepository()).ensureMember({
    userId: user.id,
    tenantId: null,
    email: null,
    method: "session",
  });
}
