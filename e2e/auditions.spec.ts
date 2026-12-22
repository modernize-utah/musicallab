import { expect, test, json, main, type Session } from "./fixtures";

test("staff publish an audition, an applicant sends a video, and staff place two roles", async ({ page, createSession, applySession, seed }) => {
  test.setTimeout(660_000);
  let buyer: Session | null = null;
  const { staff, restrictions, project } = await seed.listedShow();
  await applySession(staff);

  buyer = await createSession("member");
  await applySession(buyer);
  await page.goto(`/catalog/${project.slug}`);
  const show = main(page);
  await expect(show.getByText(restrictions, { exact: true })).toBeVisible({ timeout: 45_000 });
  await show.getByLabel("Company name").fill("Harbor High");
  await show.getByRole("button", { name: "Accept terms" }).click();
  await expect(page).toHaveURL(/\/app\/productions\//, { timeout: 45_000 });
  const production = main(page);
  await expect(production.getByRole("link", { name: "People" })).toBeVisible({ timeout: 45_000 });
  const licenseId = new URL(page.url()).pathname.split("/")[3];
  await page.goto(`/app/productions/${licenseId}/auditions/new`);
  const form = main(page);
  await form.getByLabel("Title").fill("Spring auditions");
  await expect(form.getByText("You have unsaved changes.")).toBeVisible();
  await page.getByRole("navigation", { name: "Production sections" }).getByRole("link", { name: "People" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(form.getByLabel("Title")).toHaveValue("Spring auditions");
  await form.getByLabel("Question").fill("Why this show?");
  await form.getByRole("button", { name: "Publish audition" }).click();
  await expect(page).toHaveURL(/\/auditions\/audition_/, { timeout: 45_000 });
  const auditionId = new URL(page.url()).pathname.split("/").pop() ?? "";
  await expect(main(page).getByRole("heading", { name: "Spring auditions" })).toBeVisible({ timeout: 45_000 });
  await expect(main(page).getByText("Opening an application marks it seen.")).toBeVisible();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await main(page).getByRole("button", { name: "Copy apply link" }).click();
  await expect(main(page).getByText("Apply link copied.")).toBeVisible();

  const applicant = await createSession("member");
  const invited = await json(
    await page.request.post(`/api/bff/productions/${licenseId}/invites`, {
      data: { email: `${applicant.userId}@example.com`, positions: ["volunteer"] },
    }),
  ) as { invite: { acceptPath?: string } };
  const token = invited.invite.acceptPath?.split("/").pop() ?? "";
  await applySession(applicant);
  expect((await page.request.post("/api/bff/productions/invites/accept", { data: { token } })).ok()).toBeTruthy();
  await page.goto("/app/profile");
  const profile = main(page);
  await profile.getByLabel("Birth date").fill("1990-01-01");
  await profile.getByRole("button", { name: "Save profile" }).click();
  await expect(profile.getByText("Saved.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await page.goto(`/app/auditions/${auditionId}/apply`);
  const apply = main(page);
  await apply.getByLabel("Why this show?").fill("I know the harbor.");
  await apply.getByLabel("Video").setInputFiles({ name: "audition.mp4", mimeType: "video/mp4", buffer: Buffer.from("video") });
  await apply.getByRole("button", { name: "Submit application" }).click();
  await expect(apply.getByText("Application submitted.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(buyer);
  await page.goto(`/app/productions/${licenseId}/auditions/${auditionId}`);
  await expect(main(page).getByText("Submitted", { exact: true })).toBeVisible({ timeout: 45_000 });
  await main(page).getByRole("link", { name: `${applicant.userId}@example.com` }).click();
  const review = main(page);
  await expect(review.getByText("Opening this application marks it seen.")).toBeVisible({ timeout: 45_000 });
  await expect(review.getByRole("definition").first()).toHaveText("not set", { timeout: 45_000 });
  await expect(review.getByRole("link", { name: "Audition video" })).toBeVisible();
  await review.getByLabel("Note", { exact: true }).fill("Keep her on the list");
  await expect(review.getByText("You have unsaved changes.")).toBeVisible();
  await page.getByRole("navigation", { name: "Production sections" }).getByRole("link", { name: "People" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(review.getByLabel("Note", { exact: true })).toHaveValue("Keep her on the list");
  await review.getByRole("button", { name: "Save note" }).click();
  await expect(review.getByText("Keep her on the list", { exact: true })).toBeVisible({ timeout: 45_000 });
  await page.goto(`/app/productions/${licenseId}/auditions/${auditionId}`);
  await expect(main(page).getByText("Seen", { exact: true })).toBeVisible({ timeout: 45_000 });

  await page.goto(`/app/productions/${licenseId}/casts`);
  const casts = main(page);
  await casts.getByLabel("Cast name").fill("Opening cast");
  await casts.getByRole("button", { name: "Create cast" }).click();
  await expect(casts.getByRole("heading", { name: "Opening cast" })).toBeVisible({ timeout: 45_000 });
  await casts.getByLabel("Cast list").selectOption({ label: "Opening cast" });
  await casts.getByLabel("Person").fill(`${applicant.userId}@example.com`);
  await casts.getByLabel("Character", { exact: true }).selectOption({ label: "Marina" });
  await casts.getByRole("button", { name: "Place" }).click();
  await expect(casts.getByText(`(${applicant.userId}@example.com) · Marina · principal`)).toBeVisible({ timeout: 45_000 });
  await casts.getByRole("button", { name: "Place" }).click();
  await expect(casts.getByText("That person is already placed in that role.")).toBeVisible();
  await expect(casts.getByText(`(${applicant.userId}@example.com) · Marina · principal`)).toHaveCount(1);
  await casts.getByLabel("Cast name").fill("Alternate cast");
  await casts.getByRole("button", { name: "Create cast" }).click();
  await expect(casts.getByRole("heading", { name: "Alternate cast" })).toBeVisible({ timeout: 45_000 });
  await casts.getByLabel("Understudy").check();
  await casts.getByLabel("Cast list").selectOption({ label: "Alternate cast" });
  await casts.getByLabel("Character", { exact: true }).selectOption({ label: "Theo" });
  await casts.getByRole("button", { name: "Place" }).click();
  await expect(casts.getByText(`(${applicant.userId}@example.com) · Theo · understudy`)).toBeVisible({ timeout: 45_000 });
});
