import { expect, test } from "./fixtures";

test("a member publishes a pitch and another member does not see the draft", async ({ page, createSession, applySession }) => {
  test.setTimeout(90_000);
  await applySession(await createSession("member"));

  await page.goto("/app/pitches");
  await page.getByRole("button", { name: "New pitch" }).click();
  await page.getByLabel("Title").fill("Private draft");
  await page.getByRole("button", { name: "Create pitch" }).click();
  await expect(page.getByRole("heading", { name: "Edit pitch" })).toBeVisible({ timeout: 30_000 });

  await page.goto("/app/pitches");
  await page.getByRole("button", { name: "New pitch" }).click();
  await page.getByLabel("Title").fill("The River Show");
  await page.getByRole("button", { name: "Create pitch" }).click();
  await expect(page.getByRole("heading", { name: "Edit pitch" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByLabel("Material title")).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Material title").fill("Opening theme");
  await page.getByLabel("Text", { exact: true }).fill("A quiet river.");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByText("A quiet river.")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Publish" }).click();
  const publicPage = page.getByRole("link", { name: "Public page" });
  await expect(publicPage).toBeVisible({ timeout: 20_000 });
  // Soft navigation can leave a partial RSC tree; load the public page as a full document.
  const href = await publicPage.getAttribute("href");
  expect(href).toBeTruthy();
  await page.goto(href!);
  const published = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "The River Show" }) });
  await expect(published.getByText("A quiet river.")).toBeVisible({ timeout: 20_000 });

  await applySession(await createSession("member"));
  await page.goto("/app/pitches");
  await expect(page.getByRole("heading", { name: "Pitches" })).toBeVisible();
  await expect(page.getByText("Private draft")).toHaveCount(0);
  await expect(page.getByText("The River Show")).toHaveCount(0);
});

test("removing one of two similarly named materials confirms that item", async ({ page, createSession, applySession }) => {
  test.setTimeout(90_000);
  await applySession(await createSession("member"));

  await page.goto("/app/pitches");
  await page.getByRole("button", { name: "New pitch" }).click();
  await page.getByLabel("Title").fill("Material names");
  await page.getByRole("button", { name: "Create pitch" }).click();
  await expect(page.getByRole("heading", { name: "Edit pitch" })).toBeVisible({ timeout: 30_000 });

  await page.getByRole("button", { name: "Add material" }).click();
  await page.getByLabel("Material title").fill("Harbor theme");
  await page.getByLabel("Text", { exact: true }).fill("Quiet water.");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByText("Quiet water.")).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Add material" }).click();
  await page.getByLabel("Material title").fill("Harbor theme notes");
  await page.getByLabel("Text", { exact: true }).fill("Keep it slow.");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByText("Keep it slow.")).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Remove Harbor theme", exact: true }).click();
  const dialog = page.getByRole("alertdialog", { name: "Remove Harbor theme?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Quiet water.")).toBeVisible();
  await expect(page.getByText("Keep it slow.")).toBeVisible();
});

test("an author can upload files, reopen the input, and remove one of two same-titled materials", async ({
  page,
  createSession,
  applySession,
}) => {
  test.setTimeout(120_000);
  await applySession(await createSession("member"));

  await page.goto("/app/pitches");
  await page.getByRole("button", { name: "New pitch" }).click();
  await page.getByLabel("Title").fill("File materials");
  await page.getByRole("button", { name: "Create pitch" }).click();
  await expect(page.getByRole("heading", { name: "Edit pitch" })).toBeVisible({ timeout: 30_000 });

  await page.getByRole("button", { name: "Add material" }).click();
  await page.getByLabel("Kind").selectOption("file");
  await page.getByLabel("Material title").fill("Score");
  await page.getByLabel("File").setInputFiles({
    name: "score.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.1\n%%EOF\n"),
  });
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByRole("link", { name: "Download Score" })).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByLabel("File")).toHaveCount(0);
  await page.getByLabel("Kind").selectOption("file");
  await expect(page.getByLabel("File")).toHaveValue("");
  await page.getByLabel("Material title").fill("Chart");
  await page.getByLabel("File").setInputFiles({
    name: "chart.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.1\n%%EOF\n"),
  });
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByRole("link", { name: "Download Chart" })).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Add material" }).click();
  await page.getByLabel("Material title").fill("Harbor theme");
  await page.getByLabel("Text", { exact: true }).fill("First copy.");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByText("First copy.")).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Add material" }).click();
  await page.getByLabel("Material title").fill("Harbor theme");
  await page.getByLabel("Text", { exact: true }).fill("Second copy.");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByText("Second copy.")).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Remove Harbor theme (1)" }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("alertdialog", { name: "Remove Harbor theme (1)?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Remove Harbor theme (1)" }).click();
  await expect(page.getByText("First copy.")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByText("Second copy.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Harbor theme" })).toBeVisible();
});
