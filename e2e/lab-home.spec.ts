import { expect, json, test } from "./fixtures";

test("a member does not see Staff, and a staff member does", async ({ page, request, createSession, applySession }) => {
  const member = await createSession("member");
  await applySession(member);

  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1, name: "Musical Lab" })).toBeVisible();
  await expect(page.getByRole("main").getByText("You are a member of Musical Lab.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Staff" })).toHaveCount(0);

  const promoted = await json<{ sessionToken: string }>(
    await request.post("/api/e2e/session", { data: { userId: member.userId, role: "staff" } }),
  );
  await applySession({ userId: member.userId, sessionToken: promoted.sessionToken });
  await page.reload();
  await expect(page.getByRole("region", { name: "Staff" })).toBeVisible();
});
