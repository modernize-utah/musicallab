import { expect, test, main, type Session } from "./fixtures";

test("staff send a crew announcement and a cast member does not receive it", async ({ page, createSession, applySession, seed }) => {
  test.setTimeout(660_000);
  let buyer: Session | null = null;
  const { restrictions, project } = await seed.listedShow();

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
  const crew = await createSession("member");
  const castMember = await createSession("member");

  await applySession(crew);
  await page.goto("/app/profile");
  const crewProfile = main(page);
  await crewProfile.getByLabel("Birth date").fill("1990-01-01");
  await crewProfile.getByRole("button", { name: "Save profile" }).click();
  await expect(crewProfile.getByText("Saved.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await expect(crewProfile.getByLabel("In-app notices")).toBeDisabled();

  await applySession(castMember);
  await page.goto("/app/profile");
  const castProfile = main(page);
  await castProfile.getByLabel("Birth date").fill("1991-01-01");
  await castProfile.getByRole("button", { name: "Save profile" }).click();
  await expect(castProfile.getByText("Saved.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(buyer);
  await page.goto(`/app/productions/${licenseId}/people`);
  const people = main(page);
  await people.getByRole("button", { name: "Add an invite" }).click();
  await people.getByLabel("Email").fill(`${crew.userId}@example.com`);
  await people.getByLabel("Position").selectOption("crew");
  await people.getByRole("button", { name: "Invite", exact: true }).click();
  const join = people.getByRole("link", { name: "Join with this invite" });
  await expect(join).toBeVisible({ timeout: 45_000 });
  const acceptPath = await join.getAttribute("href");
  await people.getByRole("button", { name: "Assign someone" }).click();
  await people.getByLabel("Person").fill(`${castMember.userId}@example.com`);
  await people.getByLabel("Assignment", { exact: true }).selectOption("cast");
  await people.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(people.getByText(`(${castMember.userId}@example.com) · cast`)).toBeVisible({ timeout: 45_000 });

  await applySession(crew);
  await page.goto(acceptPath ?? "/");
  const invite = main(page);
  await invite.getByRole("button", { name: "Accept invite" }).click();
  await expect(invite.getByText("You joined the production.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(buyer);
  await page.goto(`/app/productions/${licenseId}/announce`);
  const announce = main(page);
  await expect(announce.getByLabel("Cast")).toHaveCount(0);
  await announce.getByLabel("Position").selectOption("volunteer");
  await announce.getByLabel("Message", { exact: true }).fill("Nobody yet");
  await page.getByRole("navigation", { name: "Production sections" }).getByRole("link", { name: "People" }).click();
  await expect(page.getByRole("heading", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("button", { name: "Stay" }).click();
  await expect(announce.getByLabel("Message", { exact: true })).toHaveValue("Nobody yet");
  await announce.getByRole("button", { name: "Preview audience" }).click();
  await expect(announce.getByText("Resolved recipients 0")).toBeVisible({ timeout: 45_000 });
  await expect(announce.getByRole("button", { name: "Send announcement" })).toBeDisabled();
  await announce.getByLabel("Position").selectOption("crew");
  await announce.getByLabel("Message", { exact: true }).fill("Dock call is six");
  await announce.getByRole("button", { name: "Preview audience" }).click();
  await expect(announce.getByText(/Resolved recipients/)).toBeVisible({ timeout: 45_000 });
  await announce.getByLabel("Message", { exact: true }).fill("Dock call is six.");
  await expect(announce.getByText("Preview is out of date. Preview again before sending.")).toBeVisible();
  await expect(announce.getByRole("button", { name: "Send announcement" })).toBeDisabled();
  await announce.getByLabel("Message", { exact: true }).fill("Dock call is six");
  await announce.getByRole("button", { name: "Preview audience" }).click();
  await expect(announce.getByText(/Resolved recipients/)).toBeVisible({ timeout: 45_000 });
  await announce.getByRole("button", { name: "Send announcement" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Send", exact: true }).click();
  await expect(announce.getByText(/Delivered to \d+\. Skipped \d+\./)).toBeVisible({ timeout: 45_000 });

  await applySession(crew);
  await page.goto("/app/notices");
  const notices = main(page);
  await expect(notices.getByText("Dock call is six")).toBeVisible({ timeout: 45_000 });
  await expect(notices.getByText("Production announcement")).toBeVisible();
  await notices.getByRole("button", { name: "Mark read" }).click();
  await expect(notices.getByText("Read", { exact: true })).toBeFocused({ timeout: 45_000 });
  await page.reload();
  await expect(main(page).getByText("Read", { exact: true })).toBeVisible({ timeout: 45_000 });
  await expect(main(page).getByRole("button", { name: "Mark read" })).toHaveCount(0);

  await applySession(castMember);
  await page.goto("/app/notices");
  await expect(main(page).getByText("Dock call is six")).toHaveCount(0);
});
