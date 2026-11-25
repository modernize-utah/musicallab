import type { Actor } from "@/server/auth/actor";
import { createMessageService, type MessageRepository } from "@/server/messages/message-service";

const staff: Actor = { tenantId: "tenant_acme", userId: "user_staff", email: "staff@example.com", method: "session" };

describe("message service", () => {
  it("always stores an in-app message and emails only people who opted in", async () => {
    const sent: string[] = [];
    const repository: MessageRepository = {
      async roles() {
        return [{ userId: "user_staff", role: "owner", organizationId: null }];
      },
      async projectRoles() {
        return [
          { userId: "user_staff", role: "manager" },
          { userId: "user_crew", role: "staff" },
        ];
      },
      async acceptedApplicantIds() {
        return ["user_singer"];
      },
      async preferences() {
        return [
          { userId: "user_staff", email: "staff@example.com", emailOptIn: false, smsOptIn: true },
          { userId: "user_crew", email: "crew@example.com", emailOptIn: true, smsOptIn: true },
          { userId: "user_singer", email: "singer@example.com", emailOptIn: false, smsOptIn: true },
        ];
      },
      async insert() {},
      async inbox(userId) {
        return [
          {
            id: "in_1",
            messageId: "msg_1",
            tenantId: "tenant_acme",
            projectId: "project_show",
            userId,
            authorId: "user_staff",
            body: "Call time is 6",
            readAt: null,
            createdAt: "2026-11-25T00:00:00.000Z",
          },
          {
            id: "in_other",
            messageId: "msg_2",
            tenantId: "tenant_beta",
            projectId: "project_other",
            userId: "user_other",
            authorId: "user_other",
            body: "secret",
            readAt: null,
            createdAt: "2026-11-25T00:00:00.000Z",
          },
        ];
      },
      async markRead() {},
    };
    const service = createMessageService(repository, {
      send: async (message) => void sent.push(message.to),
    });
    const result = await service.send(staff, "project_show", "Call time is 6");
    expect(result.deliveries.every((delivery) => delivery.inApp && delivery.sms === false)).toBe(true);
    expect(sent).toEqual(["crew@example.com"]);
    await expect(service.inbox(staff)).resolves.toHaveLength(1);
  });
});
