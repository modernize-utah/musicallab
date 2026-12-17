import { readFile, rm } from "node:fs/promises";
import { test as teardown } from "@playwright/test";
import { deleteSession, newSession, ok, sessionCookie } from "./fixtures";
import { THRESHOLDS_FILE } from "./thresholds";

teardown("restore platform rating thresholds", async ({ request }) => {
  const saved = await readFile(THRESHOLDS_FILE, "utf8").catch(() => null);
  if (!saved) return;
  const staff = await newSession(request, "staff");
  try {
    await ok(await request.put("/api/bff/platform/rating-thresholds", { headers: { cookie: sessionCookie(staff) }, data: JSON.parse(saved) }));
    await rm(THRESHOLDS_FILE, { force: true });
  } finally {
    await deleteSession(request, staff);
  }
});
