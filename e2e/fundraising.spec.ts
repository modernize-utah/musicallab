import { randomBytes } from "node:crypto";
import { expect, test } from "./fixtures";

test("a campaign raises the plan's cash goal and opens demo creation", async ({ page, createSession, applySession }) => {
  test.setTimeout(360_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const rater = await createSession("member");
  const title = `Raise ${randomBytes(4).toString("hex")}`;
  await applySession(author);
  const created = await page.request.post("/api/bff/pitches", { data: { title } });
  expect(created.ok()).toBeTruthy();
  const { pitch } = (await created.json()) as { pitch: { id: string } };
  expect((await page.request.post(`/api/bff/pitches/${pitch.id}/publish`)).ok()).toBeTruthy();

  await applySession(rater);
  expect((await page.request.put(`/api/bff/pitches/${pitch.id}/rating`, { data: { score: 5 } })).ok()).toBeTruthy();

  await applySession(staff);
  expect(
    (
      await page.request.put(`/api/bff/staff/pitches/${pitch.id}/decision`, {
        data: { score: 4, decision: "greenlit", tosCompliant: true, comment: "Ready" },
      })
    ).ok(),
  ).toBeTruthy();
  const sponsored = await page.request.post(`/api/bff/staff/pitches/${pitch.id}/sponsor`, {
    data: { projectManagerUserId: staff.userId },
  });
  expect(sponsored.ok()).toBeTruthy();
  const { project } = (await sponsored.json()) as { project: { id: string; slug: string } };

  await page.goto(`/app/lab-projects/${project.id}/plan`);
  const plan = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Plan" }) });
  await expect(plan.getByRole("button", { name: "Add a need" })).toBeVisible({ timeout: 30_000 });
  await plan.getByRole("button", { name: "Add a need" }).click();
  await plan.getByLabel("Need title").fill("Lyrics");
  await plan.getByLabel("Category").selectOption("writing");
  await plan.getByLabel("Fulfillment").selectOption("owner");
  await plan.getByLabel("Quantity").fill("1");
  await plan.getByLabel("Rate (USD)").fill("10");
  await plan.getByRole("checkbox", { name: "Counts as cash" }).check();
  await plan.getByRole("button", { name: "Add need" }).click();
  await expect(plan.getByText("Lyrics owner")).toBeVisible({ timeout: 30_000 });
  await expect(plan.getByText("Cash to raise $0.00")).toBeVisible();

  await plan.getByLabel("Need title").fill("Arranging");
  await plan.getByLabel("Category").selectOption("music");
  await plan.getByLabel("Fulfillment").selectOption("paid");
  await plan.getByLabel("Quantity").fill("1");
  await plan.getByLabel("Unit").fill("hour");
  await plan.getByLabel("Rate (USD)").fill("50");
  await plan.getByLabel("Provider").fill(rater.userId);
  await plan.getByRole("button", { name: "Add need" }).click();
  await expect(plan.getByText("Cash to raise $50.00")).toBeVisible({ timeout: 30_000 });

  await plan.getByRole("button", { name: "Add a milestone" }).click();
  await plan.getByLabel("Milestone title").fill("Demo funds");
  await plan.getByLabel("Kind").selectOption("funding");
  await plan.getByRole("button", { name: "Add milestone" }).click();
  await expect(plan.getByText("Demo funds pending")).toBeVisible({ timeout: 30_000 });

  await page.goto(`/app/lab-projects/${project.id}/campaign`);
  const campaign = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Campaign" }) });
  await expect(campaign.getByLabel("Story")).toBeVisible({ timeout: 30_000 });
  await campaign.getByLabel("Story").fill("Help us arrange the score.");
  await page.getByRole("link", { name: "Lab project", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("button", { name: "Stay" }).click();
  await expect(campaign.getByLabel("Story")).toHaveValue("Help us arrange the score.");
  await expect(campaign.getByText("You have unsaved changes.")).toBeVisible();
  await campaign.getByRole("button", { name: "Save story" }).click();
  await expect(campaign.getByText("You have unsaved changes.")).toHaveCount(0, { timeout: 30_000 });
  await campaign.getByRole("button", { name: "Add a package" }).click();
  await campaign.getByLabel("Package name").fill("Tickets for two");
  await campaign.getByLabel("Price (USD)").fill("50");
  await campaign.getByLabel("Inventory").fill("2");
  await campaign.getByLabel("Tickets").fill("2");
  await campaign.getByRole("button", { name: "Add package" }).click();
  await expect(campaign.getByText("Tickets for two $50.00")).toBeVisible({ timeout: 30_000 });
  await campaign.getByRole("button", { name: "Publish" }).click();
  await expect(campaign.getByText("Goal $50.00")).toBeVisible({ timeout: 30_000 });

  await applySession(rater);
  await page.goto(`/campaigns/${project.slug}`);
  const publicCampaign = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(publicCampaign.getByText("Musical Lab runs this fundraiser. Musical Lab is a nonprofit subsidiary of Modernize Utah.")).toBeVisible({ timeout: 30_000 });
  await expect(publicCampaign.getByText("Checkout arrives through Zeffy. This page does not charge a card.")).toBeVisible();
  await expect(publicCampaign.getByText("Money received $0.00")).toBeVisible();
  await publicCampaign.getByRole("button", { name: "Pledge" }).click();
  await expect(publicCampaign.getByText("Pledged.")).toBeVisible({ timeout: 30_000 });

  await applySession(staff);
  await page.goto(`/app/lab-projects/${project.id}/campaign`);
  const reconcile = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Campaign" }) });
  await expect(reconcile.getByLabel("Reference")).toBeVisible({ timeout: 30_000 });
  await reconcile.getByLabel("Reference").fill("zeffy-1");
  await reconcile.getByRole("button", { name: "Record paid" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Record paid" }).click();
  await expect(reconcile.getByText("Money received $50.00")).toBeVisible({ timeout: 30_000 });
  await page.reload();
  const recorded = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Campaign" }) });
  await expect(recorded.getByText("Money received $50.00")).toBeVisible({ timeout: 30_000 });
  await recorded.getByRole("button", { name: "Confirm providers" }).click();
  await expect(recorded.getByRole("button", { name: "Open demo creation" })).toBeEnabled({ timeout: 30_000 });
  await recorded.getByRole("button", { name: "Open demo creation" }).click();
  await expect(recorded.getByText("Demo creation", { exact: true })).toBeVisible({ timeout: 30_000 });

  await page.goto(`/app/lab-projects/${project.id}`);
  const home = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(home.getByText("Demo creation")).toBeVisible({ timeout: 30_000 });
  await expect(home.getByText("In Development")).toBeVisible();
  await expect(home.getByText("Cash to raise $50.00")).toBeVisible();
});
