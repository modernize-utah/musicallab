import type { Actor } from "@/server/auth/actor";
import { parseBirthDate } from "@/lib/age";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type Profile = {
  userId: string;
  displayName: string;
  birthDate: string | null;
  phone: string;
  emailOptIn: boolean;
  smsOptIn: boolean;
  activeTenantId: string | null;
};

export type ProfileRepository = {
  get(userId: string): Promise<Profile | null>;
  save(profile: Profile): Promise<Profile>;
};

export function createProfileService(repository: ProfileRepository) {
  return {
    async get(actor: Actor) {
      if (!actor.userId) {
        throw new TenantScopeError("unauthorized");
      }
      return (
        (await repository.get(actor.userId)) ?? {
          userId: actor.userId,
          displayName: "",
          birthDate: null,
          phone: "",
          emailOptIn: false,
          smsOptIn: false,
          activeTenantId: actor.tenantId,
        }
      );
    },
    async update(
      actor: Actor,
      input: Partial<Pick<Profile, "displayName" | "birthDate" | "phone" | "emailOptIn" | "smsOptIn">>,
    ) {
      const current = await this.get(actor);
      const phone = input.phone !== undefined ? input.phone.trim() : current.phone;
      const smsOptIn = input.smsOptIn ?? current.smsOptIn;
      if (smsOptIn && !phone) {
        throw new ValidationError("Add a phone number to opt into text messages");
      }
      const saved = await repository.save({
        ...current,
        displayName: input.displayName !== undefined ? input.displayName.trim() : current.displayName,
        birthDate: input.birthDate === undefined ? current.birthDate : input.birthDate ? parseBirthDate(input.birthDate) : null,
        phone,
        emailOptIn: input.emailOptIn ?? current.emailOptIn,
        smsOptIn,
      });
      if (saved.userId !== actor.userId) {
        throw new TenantScopeError("Profile user does not match the active user");
      }
      return saved;
    },
  };
}

export type ProfileService = ReturnType<typeof createProfileService>;
