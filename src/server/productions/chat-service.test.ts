import { canChat, createChatService, type ChatChannel, type ChatMessage, type ChatRepository } from "@/server/productions/chat-service";

const today = "2026-12-09";
const policy = { state: "default", guardianRequiredUnder: 18, chatLimited: true };
const youth = { userId: "user_youth", birthDate: "2012-01-01", chatOptIn: true };
const parent = { userId: "user_parent", birthDate: "1980-01-01", chatOptIn: true };
const cast = { userId: "user_cast", birthDate: "1990-01-01", chatOptIn: true };
const relationships = [{ kind: "guardian" as const, fromUserId: "user_parent", toUserId: "user_youth" }];

describe("canChat", () => {
  it("allows a minor with a guardian and refuses a cast peer", () => {
    expect(() => canChat({ a: youth, b: parent, policy, relationships, staffIds: [], today })).not.toThrow();
    expect(() => canChat({ a: youth, b: cast, policy, relationships, staffIds: [], today })).toThrow("A minor can chat with a guardian or assigned staff");
  });
});

function fixture() {
  const channels: Array<ChatChannel & { tenantId: string }> = [];
  const messages: Array<ChatMessage & { tenantId: string }> = [];
  const opted = new Set(["user_admin", "user_cast"]);
  const repository: ChatRepository = {
    license: async (id) => (id === "lic_a" ? { producerTenantId: "tenant_school_a", status: "accepted", state: null } : null),
    role: async (_tenantId, userId) => (userId === "user_admin" ? "owner" : userId === "user_outsider" ? null : "member"),
    assignments: async () => [
      { userId: "user_admin", position: "staff" },
      { userId: "user_cast", position: "cast" },
      { userId: "user_youth", position: "cast" },
      { userId: "user_parent", position: "parent" },
      { userId: "user_other", position: "crew" },
    ],
    relationships: async () => relationships,
    policies: async () => [policy],
    person: async (userId) => {
      const birthDate = userId === "user_youth" ? "2012-01-01" : "1990-01-01";
      return { userId, birthDate, chatOptIn: opted.has(userId) };
    },
    setOptIn: async (userId, enabled) => {
      if (enabled) opted.add(userId);
      else opted.delete(userId);
    },
    channels: async (tenantId, licenseId) => channels.filter((channel) => channel.tenantId === tenantId && channel.licenseId === licenseId),
    channel: async (tenantId, channelId) => channels.find((channel) => channel.tenantId === tenantId && channel.id === channelId) ?? null,
    insertChannel: async (tenantId, channel) => {
      channels.push({ ...channel, tenantId });
    },
    messages: async (tenantId, channelId) => messages.filter((message) => message.tenantId === tenantId && message.channelId === channelId),
    insertMessage: async (tenantId, message) => {
      messages.push({ ...message, tenantId });
    },
  };
  let n = 0;
  const service = createChatService(repository, { now: () => new Date("2026-12-09T12:00:00Z"), createId: (prefix) => `${prefix}_${++n}` });
  return { service, channels };
}

const admin = { tenantId: "tenant_school_a", userId: "user_admin", email: null, method: "session" as const };
const member = { tenantId: "tenant_school_a", userId: "user_cast", email: null, method: "session" as const };

describe("chat service", () => {
  it("requires opt-in, returns the same direct message, and hides it from someone else", async () => {
    const { service } = fixture();
    await expect(service.openDm(member, "lic_a", "user_admin")).resolves.toMatchObject({ kind: "dm" });
    const again = await service.openDm(admin, "lic_a", "user_cast");
    const first = await service.openDm(member, "lic_a", "user_admin");
    expect(again?.id).toBe(first?.id);
    await service.setChatOptIn(member, false);
    await expect(service.post(member, first?.id ?? "", "Hello")).rejects.toThrow("Chat is opt-in");
    await service.setChatOptIn(member, true);
    const message = await service.post(member, first?.id ?? "", "Hello from the dock");
    expect(message?.body).toBe("Hello from the dock");
    expect(await service.listMessages({ ...admin, tenantId: "tenant_school_b" }, first?.id ?? "")).toBeNull();
    expect(await service.listChannels({ ...member, userId: "user_other" }, "lic_a")).toEqual([]);
  });
});
