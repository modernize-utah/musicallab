import type { ChatService } from "@/server/productions/chat-service";
import { DEFAULT_KEYS, TENANT_A } from "@/test/actors";
import { call, createTestApi } from "@/test/api";
import { fake, ownedBy } from "@/test/fakes";

function setup() {
  const chat = fake<ChatService>("chat", {
    listChannels: ownedBy(TENANT_A, [{ id: "channel_1", name: "Cast" }]),
    openDm: ownedBy(TENANT_A, { id: "channel_dm", kind: "dm" }),
    createGroup: ownedBy(TENANT_A, { id: "channel_group", kind: "group" }),
    post: ownedBy(TENANT_A, { id: "message_1", body: "Hello" }),
  } as Partial<ChatService>);
  return { api: createTestApi({ chat }), chat };
}

describe("chat API", () => {
  it("lists channels for the production's tenant and hides them from another tenant", async () => {
    const { api } = setup();

    expect(await (await call(api, "/productions/license_1/channels", { key: "wak_a" })).json()).toEqual({
      channels: [{ id: "channel_1", name: "Cast" }],
    });
    expect((await call(api, "/productions/license_1/channels", { key: "wak_b" })).status).toBe(404);
  });

  it("opens a direct message with the first member and a group with all of them", async () => {
    const { api, chat } = setup();

    const dm = await call(api, "/productions/license_1/channels", { key: "wak_a", body: { kind: "dm", memberIds: ["user_c"] } });
    expect(dm.status).toBe(201);
    expect(chat.openDm).toHaveBeenCalledWith(DEFAULT_KEYS.wak_a, "license_1", "user_c");

    const group = await call(api, "/productions/license_1/channels", {
      key: "wak_a",
      body: { kind: "group", name: "Leads", memberIds: ["user_c", "user_d"] },
    });
    expect(group.status).toBe(201);
    expect(chat.createGroup).toHaveBeenCalledWith(DEFAULT_KEYS.wak_a, "license_1", { name: "Leads", memberIds: ["user_c", "user_d"] });
  });

  it("rejects a channel of an unknown kind and a message without a body", async () => {
    const { api } = setup();

    expect((await call(api, "/productions/license_1/channels", { key: "wak_a", body: { kind: "room", memberIds: [] } })).status).toBe(400);
    expect((await call(api, "/channels/channel_1/messages", { key: "wak_a", body: {} })).status).toBe(400);
    expect((await call(api, "/channels/channel_1/messages", { key: "wak_b", body: { body: "Hi" } })).status).toBe(404);
  });
});
