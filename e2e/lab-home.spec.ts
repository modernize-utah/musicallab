import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";

test("a member does not see Staff, and a staff member does", async ({ page, request }) => {
  const userId = `user_${randomBytes(8).toString("hex")}`;
  const secure = process.env.NODE_ENV === "production";
  const created = await request.post("/api/e2e/session", { data: { userId, role: "member" } });
  expect(created.ok()).toBeTruthy();
  const { sessionToken } = (await created.json()) as { sessionToken: string };

  try {
    await page.context().addCookies([
      {
        name: secure ? "__Secure-authjs.session-token" : "authjs.session-token",
        value: sessionToken,
        url: "http://127.0.0.1:3000",
        httpOnly: true,
        secure,
        sameSite: "Lax",
      },
    ]);

    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1, name: "Musical Lab" })).toBeVisible();
    await expect(page.getByRole("main").getByText("You are a member of Musical Lab.")).toBeVisible();
    await expect(page.getByRole("region", { name: "Staff" })).toHaveCount(0);

    const staff = await request.post("/api/e2e/session", { data: { userId, role: "staff" } });
    expect(staff.ok()).toBeTruthy();
    const staffBody = (await staff.json()) as { sessionToken: string };
    await page.context().addCookies([
      {
        name: secure ? "__Secure-authjs.session-token" : "authjs.session-token",
        value: staffBody.sessionToken,
        url: "http://127.0.0.1:3000",
        httpOnly: true,
        secure,
        sameSite: "Lax",
      },
    ]);
    await page.reload();
    await expect(page.getByRole("region", { name: "Staff" })).toBeVisible();
  } finally {
    await request.delete("/api/e2e/session", { data: { userId } });
  }
});
