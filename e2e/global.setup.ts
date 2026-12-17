import { writeFile } from "node:fs/promises";
import { test as setup } from "@playwright/test";
import { deleteSession, json, newSession, ok, sessionCookie } from "./fixtures";
import { E2E_THRESHOLDS, THRESHOLDS_FILE } from "./thresholds";

/**
 * Rating thresholds are platform-wide. Specs that greenlight a show need one five-star rating to be
 * enough, so the run sets that once here instead of each spec changing it in parallel.
 */
setup("seed platform rating thresholds", async ({ request }) => {
  const staff = await newSession(request, "staff");
  try {
    const headers = { cookie: sessionCookie(staff) };
    const previous = await json(await request.get("/api/bff/platform/rating-thresholds", { headers }));
    await writeFile(THRESHOLDS_FILE, JSON.stringify(previous));
    await ok(await request.put("/api/bff/platform/rating-thresholds", { headers, data: E2E_THRESHOLDS }));
  } finally {
    await deleteSession(request, staff);
  }
});
