import { ageOn, type MinorPolicy, type PersonRelationship } from "@/lib/minors";
import type { Actor } from "@/server/auth/actor";
import { ValidationError } from "@/server/tenancy/errors";
import { createId as newId } from "@/server/ids";

const LIMIT = 4000;

export type ChatPerson = { userId: string; birthDate: string | null; chatOptIn: boolean };

export function canChat(input: {
  a: ChatPerson;
  b: ChatPerson;
  policy: MinorPolicy;
  relationships: PersonRelationship[];
  staffIds: string[];
  today: string;
}) {
  if (!input.a.chatOptIn || !input.b.chatOptIn) throw new ValidationError("Chat is opt-in for both people");
  if (!input.policy.chatLimited) return;
  const limited = (person: ChatPerson) => Boolean(person.birthDate) && ageOn(person.birthDate ?? "", input.today) < input.policy.guardianRequiredUnder;
  if (!limited(input.a) && !limited(input.b)) return;
  const allowed = (minor: ChatPerson, other: ChatPerson) => {
    if (other.userId === minor.userId) return true;
    if (input.staffIds.includes(other.userId)) return true;
    return input.relationships.some(
      (link) => (link.kind === "parent" || link.kind === "guardian") && link.toUserId === minor.userId && link.fromUserId === other.userId,
    );
  };
  if (limited(input.a) && !allowed(input.a, input.b)) {
    throw new ValidationError("A minor can chat with a guardian or assigned staff");
  }
  if (limited(input.b) && !allowed(input.b, input.a)) {
    throw new ValidationError("A minor can chat with a guardian or assigned staff");
  }
}

export type ChatChannel = { id: string; licenseId: string; kind: "group" | "dm"; name: string; memberIds: string[] };
export type ChatMessage = { id: string; channelId: string; authorUserId: string; body: string; createdAt: string };

export type ChatRepository = {
  license(licenseId: string): Promise<{ producerTenantId: string; status: string; state: string | null } | null>;
  role(tenantId: string, userId: string): Promise<string | null>;
  assignments(tenantId: string, licenseId: string): Promise<Array<{ userId: string; position: string }>>;
  relationships(tenantId: string): Promise<PersonRelationship[]>;
  policies(): Promise<MinorPolicy[]>;
  person(userId: string): Promise<ChatPerson | null>;
  setOptIn(userId: string, enabled: boolean): Promise<void>;
  channels(tenantId: string, licenseId: string): Promise<ChatChannel[]>;
  channel(tenantId: string, channelId: string): Promise<ChatChannel | null>;
  insertChannel(tenantId: string, channel: ChatChannel): Promise<void>;
  messages(tenantId: string, channelId: string): Promise<ChatMessage[]>;
  insertMessage(tenantId: string, message: ChatMessage): Promise<void>;
};

export function createChatService(repository: ChatRepository, options?: { now?: () => Date; createId?: (prefix: string) => string }) {
  const now = options?.now ?? (() => new Date());
  const createId = options?.createId ?? newId;

  async function gate(actor: Actor, licenseId: string) {
    const license = await repository.license(licenseId);
    if (!license || license.status !== "accepted" || actor.tenantId !== license.producerTenantId || !actor.userId) return null;
    const role = await repository.role(license.producerTenantId, actor.userId);
    if (!role) return null;
    return license;
  }

  async function context(tenantId: string, licenseId: string) {
    const [assignments, relationships, policies, license] = await Promise.all([
      repository.assignments(tenantId, licenseId),
      repository.relationships(tenantId),
      repository.policies(),
      repository.license(licenseId),
    ]);
    const policy = policies.find((row) => row.state === license?.state) ?? policies.find((row) => row.state === "default") ?? {
      state: "default",
      guardianRequiredUnder: 18,
      chatLimited: true,
    };
    const staff = new Set(assignments.filter((row) => row.position === "staff").map((row) => row.userId));
    const roleIds = assignments.map((row) => row.userId);
    return { policy, relationships, staff, memberIds: roleIds, today: now().toISOString().slice(0, 10) };
  }

  async function people(userIds: string[]) {
    const rows = await Promise.all(userIds.map((userId) => repository.person(userId)));
    return rows.filter((row): row is ChatPerson => Boolean(row));
  }

  return {
    canChat,
    async setChatOptIn(actor: Actor, enabled: boolean) {
      if (!actor.userId) throw new ValidationError("Sign in before changing chat");
      await repository.setOptIn(actor.userId, enabled);
      return { enabled };
    },
    async chatPreference(actor: Actor) {
      if (!actor.userId) return { enabled: false };
      const self = await repository.person(actor.userId);
      return { enabled: self?.chatOptIn === true };
    },
    async listChannels(actor: Actor, licenseId: string) {
      const license = await gate(actor, licenseId);
      if (!license) return null;
      const channels = await repository.channels(license.producerTenantId, licenseId);
      return channels.filter((channel) => channel.memberIds.includes(actor.userId ?? ""));
    },
    async createGroup(actor: Actor, licenseId: string, input: { name: string; memberIds: string[] }) {
      const license = await gate(actor, licenseId);
      if (!license) return null;
      const name = input.name.trim();
      if (!name) throw new ValidationError("A group needs a name");
      if (!input.memberIds.length) throw new ValidationError("Choose the people in the group");
      const ids = [...new Set([actor.userId ?? "", ...input.memberIds])];
      await this.assertMembers(actor, license.producerTenantId, licenseId, ids);
      const channel: ChatChannel = { id: createId("channel"), licenseId, kind: "group", name, memberIds: ids };
      await repository.insertChannel(license.producerTenantId, channel);
      return channel;
    },
    async openDm(actor: Actor, licenseId: string, otherUserId: string) {
      const license = await gate(actor, licenseId);
      if (!license) return null;
      const existing = (await repository.channels(license.producerTenantId, licenseId)).find(
        (channel) => channel.kind === "dm" && channel.memberIds.length === 2 && channel.memberIds.includes(actor.userId ?? "") && channel.memberIds.includes(otherUserId),
      );
      if (existing) return existing;
      await this.assertMembers(actor, license.producerTenantId, licenseId, [actor.userId ?? "", otherUserId]);
      const channel: ChatChannel = { id: createId("channel"), licenseId, kind: "dm", name: "", memberIds: [actor.userId ?? "", otherUserId] };
      await repository.insertChannel(license.producerTenantId, channel);
      return channel;
    },
    async assertMembers(actor: Actor, tenantId: string, licenseId: string, memberIds: string[]) {
      const ctx = await context(tenantId, licenseId);
      const role = await repository.role(tenantId, actor.userId ?? "");
      const staffIds = [...ctx.staff];
      if (role === "owner" || role === "producer_admin") staffIds.push(actor.userId ?? "");
      const roster = await people(memberIds);
      if (roster.length !== memberIds.length) throw new ValidationError("Every person needs a profile");
      const assigned = new Set(ctx.memberIds.concat(staffIds));
      if (roster.some((person) => !assigned.has(person.userId) && person.userId !== actor.userId)) {
        throw new ValidationError("Chat stays inside the production");
      }
      for (let i = 0; i < roster.length; i += 1) {
        for (let j = i + 1; j < roster.length; j += 1) {
          const left = roster[i];
          const right = roster[j];
          if (!left || !right) continue;
          canChat({ a: left, b: right, policy: ctx.policy, relationships: ctx.relationships, staffIds, today: ctx.today });
        }
      }
    },
    async post(actor: Actor, channelId: string, body: string) {
      if (!actor.tenantId || !actor.userId) return null;
      const channel = await repository.channel(actor.tenantId, channelId);
      if (!channel || !channel.memberIds.includes(actor.userId)) return null;
      const text = body.trim();
      if (!text) throw new ValidationError("A message needs text");
      if (text.length > LIMIT) throw new ValidationError("A message can be 4000 characters");
      const self = await repository.person(actor.userId);
      if (!self?.chatOptIn) throw new ValidationError("Chat is opt-in for both people");
      await this.assertMembers(actor, actor.tenantId, channel.licenseId, channel.memberIds);
      const message: ChatMessage = { id: createId("chat"), channelId, authorUserId: actor.userId, body: text, createdAt: now().toISOString() };
      await repository.insertMessage(actor.tenantId, message);
      return message;
    },
    async listMessages(actor: Actor, channelId: string) {
      if (!actor.tenantId || !actor.userId) return null;
      const channel = await repository.channel(actor.tenantId, channelId);
      if (!channel || !channel.memberIds.includes(actor.userId)) return null;
      return repository.messages(actor.tenantId, channelId);
    },
  };
}

export type ChatService = ReturnType<typeof createChatService>;
