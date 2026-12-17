import { inflateSync } from "node:zlib";
import { expect, test, main, type Session } from "./fixtures";

function pdfWords(bytes: Buffer) {
  const start = bytes.indexOf(Buffer.from("stream\n"));
  const end = bytes.indexOf(Buffer.from("\nendstream"), start);
  return inflateSync(bytes.subarray(start + 7, end))
    .toString("latin1")
    .replace(/<([0-9A-Fa-f]+)>/g, (token, hex: string) => (hex.length % 2 === 0 ? Buffer.from(hex, "hex").toString("latin1") : token));
}

test("a company reads one scene, follows next, and orders scripts at the terms price", async ({ page, createSession, applySession, seed }) => {
  test.setTimeout(660_000);
  let buyer: Session | null = null;
  let outsider: Session | null = null;
  const { restrictions, project } = await seed.listedShow();

  buyer = await createSession("member");
  outsider = await createSession("member");
  await applySession(buyer);
  await page.goto(`/catalog/${project.slug}`);
  const show = main(page);
  await expect(show.getByText(restrictions, { exact: true })).toBeVisible({ timeout: 45_000 });
  await show.getByLabel("Company name").fill("Harbor High");
  await show.getByRole("button", { name: "Accept terms" }).click();
  await expect(page).toHaveURL(/\/app\/productions\//, { timeout: 45_000 });
  const production = main(page);
  await expect(production.getByText("Marina", { exact: true })).toBeVisible({ timeout: 45_000 });
  await page.setViewportSize({ width: 390, height: 800 });
  await production.getByRole("link", { name: "Opening" }).click();
  await expect(page).toHaveURL(/\/scenes\//, { timeout: 45_000 });
  const reader = main(page);
  await expect(reader.getByRole("heading", { level: 1, name: "Opening" })).toBeVisible();
  await expect(reader.getByText("Hello Marina", { exact: true }).first()).toBeVisible();
  await expect(reader.getByText("Characters: Marina", { exact: true })).toBeVisible();
  await expect(reader.getByRole("heading", { level: 2, name: "Production notes" })).toBeVisible();
  await expect(reader.getByText("Keep the harbor quiet.", { exact: true })).toBeVisible();
  const opening = new URL(page.url()).pathname.split("/");
  const licenseId = opening[3];
  const sceneId = opening[5];
  const download = await page.request.get(`/api/bff/productions/${licenseId}/scenes/${sceneId}/download`);
  expect(download.headers()["content-type"]).toContain("pdf");
  const bytes = await download.body();
  const text = pdfWords(bytes);
  expect(text).toContain("Marina");
  expect(text).not.toContain("[[character:");
  await reader.getByRole("link", { name: "Next" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Closing" })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("link", { name: "Order scripts" }).click();
  await page.getByLabel("Recipient name").fill("Harbor High");
  await page.getByLabel("Address").fill("1 Dock Street");
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("Stored unit price $0.00", { exact: true })).toBeVisible({ timeout: 45_000 });
  await applySession(outsider);
  const denied = await page.request.get(`/api/bff/productions/${licenseId}/scenes/${sceneId}`);
  expect(denied.status()).toBe(404);
});
