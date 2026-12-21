import { randomBytes } from "node:crypto";
import { assertAdultGuardian, assertMayCast, assertMayMessage, resolvePolicy, type MinorPolicy, type PersonRelationship } from "@/lib/minors";
import type { Actor } from "@/server/auth/actor";
import { sendAppEmail } from "@/server/mail";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { hashToken } from "@/server/ids";

const POSITIONS = ["staff", "cast", "volunteer", "parent", "crew"] as const;
export type Position = (typeof POSITIONS)[number];
const ADMIN = new Set(["owner", "producer_admin"]);
const DAY = 24 * 60 * 60 * 1000;

export type ProductionPerson = {
  userId: string;
  position: string;
};

export type ProductionMember = { userId: string; name: string; email: string };

export type ProductionInvite = {
  id: string;
  email: string;
  positions: string[];
  expiresAt: string;
  acceptedAt: string | null;
  acceptPath?: string;
};

export type PeopleRepository = {
  license(licenseId: string): Promise<{ producerTenantId: string; status: string; state: string | null; title: string } | null>;
  role(tenantId: string, userId: string): Promise<string | null>;
  ensureMember(tenantId: string, userId: string): Promise<void>;
  assignments(tenantId: string, licenseId: string): Promise<ProductionPerson[]>;
  insertAssignment(tenantId: string, licenseId: string, userId: string, position: Position): Promise<void>;
  relationships(tenantId: string): Promise<PersonRelationship[]>;
  invites(tenantId: string, licenseId: string): Promise<Array<{ email: string; positions: string[]; acceptedAt: string | null }>>;
  members(tenantId: string): Promise<string[]>;
  people(userIds: string[]): Promise<ProductionMember[]>;
  userByEmail(email: string): Promise<ProductionMember | null>;
  insertRelationship(tenantId: string, link: PersonRelationship): Promise<void>;
  policies(): Promise<MinorPolicy[]>;
  birthDate(userId: string): Promise<string | null>;
  savePerformer(userId: string, fields: { vocalRange: string; training: string; interests: string }): Promise<void>;
  readPerformer(userId: string): Promise<{ vocalRange: string; training: string; interests: string }>;
  listMedia(userId: string): Promise<Array<{ id: string; kind: string; url: string }>>;
  insertMedia(userId: string, media: { kind: string; url: string; pathname: string; contentType: string }): Promise<void>;
  insertInvite(tenantId: string, invite: { licenseId: string; email: string; positions: Position[]; tokenHash: string; expiresAt: Date }): Promise<string>;
  findInvite(tokenHash: string): Promise<{ id: string; tenantId: string; licenseId: string; email: string; positions: string[]; expiresAt: string; acceptedAt: string | null } | null>;
  markAccepted(tenantId: string, inviteId: string): Promise<void>;
};

export function profileMediaPrefix(userId: string) {
  return `tenants/${PLATFORM_TENANT_ID}/profiles/${userId}/`;
}

function today(now: Date) {
  return now.toISOString().slice(0, 10);
}

function positions(values: string[]): Position[] {
  if (!values.length || values.some((value) => !POSITIONS.includes(value as Position))) {
    throw new ValidationError("Choose a production position");
  }
  return values as Position[];
}

export function createPeopleService(
  repository: PeopleRepository,
  isStaff: (actor: Actor) => Promise<boolean>,
  options?: { now?: () => Date; mailConfigured?: () => boolean },
) {
  const now = options?.now ?? (() => new Date());
  const mailConfigured = options?.mailConfigured ?? (() => Boolean(process.env.AUTH_RESEND_KEY && process.env.EMAIL_FROM));

  async function gate(actor: Actor, licenseId: string, admin: boolean) {
    const license = await repository.license(licenseId);
    if (!license || license.status !== "accepted") return null;
    const staff = await isStaff(actor);
    if (staff && !admin) return license;
    if (!actor.tenantId || actor.tenantId !== license.producerTenantId) return null;
    const role = await repository.role(license.producerTenantId, actor.userId ?? "");
    if (!role) return null;
    if (admin && !ADMIN.has(role)) throw new TenantScopeError("Only a company admin can manage people");
    return license;
  }

  async function policyFor(state: string | null) {
    return resolvePolicy(state, await repository.policies());
  }

  return {
    assertMayCast,
    assertMayMessage,
    async list(actor: Actor, licenseId: string) {
      const license = await gate(actor, licenseId, false);
      if (!license) return null;
      const [assignments, relationships, invites, members] = await Promise.all([
        repository.assignments(license.producerTenantId, licenseId),
        repository.relationships(license.producerTenantId),
        repository.invites(license.producerTenantId, licenseId),
        repository.members(license.producerTenantId),
      ]);
      const role = actor.tenantId === license.producerTenantId ? await repository.role(license.producerTenantId, actor.userId ?? "") : null;
      const people = await repository.people([
        ...members,
        ...assignments.map((row) => row.userId),
        ...relationships.flatMap((row) => [row.fromUserId, row.toUserId]),
      ]);
      return { assignments, relationships, invites, members, people, canManage: role ? ADMIN.has(role) : false };
    },
    async lookup(actor: Actor, licenseId: string, email: string) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      const person = await repository.userByEmail(email.trim().toLowerCase());
      if (!person) throw new ValidationError("No account uses that email");
      return person;
    },
    async invite(actor: Actor, licenseId: string, input: { email: string; positions: string[] }) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      const email = input.email.trim().toLowerCase();
      if (!email.includes("@")) throw new ValidationError("Invite email is required");
      const chosen = positions(input.positions);
      const token = randomBytes(24).toString("hex");
      const expiresAt = new Date(now().getTime() + 14 * DAY);
      const id = await repository.insertInvite(license.producerTenantId, {
        licenseId,
        email,
        positions: chosen,
        tokenHash: hashToken(token),
        expiresAt,
      });
      const acceptPath = `/app/productions/invites/${token}`;
      const invite: ProductionInvite = {
        id,
        email,
        positions: chosen,
        expiresAt: expiresAt.toISOString(),
        acceptedAt: null,
      };
      if (mailConfigured()) {
        await sendAppEmail({
          to: email,
          subject: "You are invited to a production",
          text: `Open ${acceptPath} to join.`,
        });
      } else {
        invite.acceptPath = acceptPath;
      }
      return invite;
    },
    async previewInvite(actor: Actor, token: string) {
      const invite = await repository.findInvite(hashToken(token));
      if (!invite || invite.acceptedAt || new Date(invite.expiresAt).getTime() <= now().getTime()) {
        throw new ValidationError("This invite is no longer valid");
      }
      const license = await repository.license(invite.licenseId);
      if (!license) throw new ValidationError("This invite is no longer valid");
      const email = actor.email?.trim().toLowerCase() ?? "";
      return {
        title: license.title,
        positions: invite.positions,
        email: invite.email,
        accountEmail: actor.email ?? "",
        wrongAccount: !email || email !== invite.email,
      };
    },
    async accept(actor: Actor, token: string) {
      const invite = await repository.findInvite(hashToken(token));
      if (!invite || invite.acceptedAt || new Date(invite.expiresAt).getTime() <= now().getTime()) {
        throw new ValidationError("This invite is no longer valid");
      }
      if (!actor.email || actor.email.toLowerCase() !== invite.email) {
        throw new ValidationError("This invite is for a different email");
      }
      const license = await repository.license(invite.licenseId);
      if (!license) throw new ValidationError("This invite is no longer valid");
      const policy = await policyFor(license.state);
      const links = await repository.relationships(invite.tenantId);
      for (const position of positions(invite.positions)) {
        if (position === "cast") {
          assertMayCast({
            userId: actor.userId ?? "",
            birthDate: await repository.birthDate(actor.userId ?? ""),
            relationships: links,
            policy,
            today: today(now()),
          });
        }
      }
      await repository.ensureMember(invite.tenantId, actor.userId ?? "");
      for (const position of positions(invite.positions)) {
        await repository.insertAssignment(invite.tenantId, invite.licenseId, actor.userId ?? "", position);
      }
      await repository.markAccepted(invite.tenantId, invite.id);
      return { licenseId: invite.licenseId, tenantId: invite.tenantId };
    },
    async assign(actor: Actor, licenseId: string, input: { userId: string; position: string }) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      const [position] = positions([input.position]);
      if (position === "cast") {
        const policy = await policyFor(license.state);
        assertMayCast({
          userId: input.userId,
          birthDate: await repository.birthDate(input.userId),
          relationships: await repository.relationships(license.producerTenantId),
          policy,
          today: today(now()),
        });
      }
      await repository.insertAssignment(license.producerTenantId, licenseId, input.userId, position);
      return { userId: input.userId, position };
    },
    async link(actor: Actor, licenseId: string, input: PersonRelationship) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      if (input.kind !== "parent" && input.kind !== "guardian" && input.kind !== "sibling") {
        throw new ValidationError("Choose parent, guardian, or sibling");
      }
      if (input.kind !== "sibling") {
        const policy = await policyFor(license.state);
        assertAdultGuardian(await repository.birthDate(input.fromUserId), policy, today(now()));
      }
      await repository.insertRelationship(license.producerTenantId, input);
      return input;
    },
    async readProfile(actor: Actor) {
      return repository.readPerformer(actor.userId ?? "");
    },
    async listMedia(actor: Actor) {
      return repository.listMedia(actor.userId ?? "");
    },
    async updateProfile(actor: Actor, fields: { vocalRange: string; training: string; interests: string }) {
      await repository.savePerformer(actor.userId ?? "", {
        vocalRange: fields.vocalRange.trim(),
        training: fields.training.trim(),
        interests: fields.interests.trim(),
      });
    },
    async addMedia(actor: Actor, media: { kind: string; url: string; pathname: string; contentType: string }) {
      if (media.kind !== "image" && media.kind !== "audio" && media.kind !== "link") {
        throw new ValidationError("Choose image, audio, or link");
      }
      if (!media.pathname.startsWith(profileMediaPrefix(actor.userId ?? ""))) {
        throw new ValidationError("Profile media must stay with its owner");
      }
      await repository.insertMedia(actor.userId ?? "", media);
    },
  };
}

export type PeopleService = ReturnType<typeof createPeopleService>;
