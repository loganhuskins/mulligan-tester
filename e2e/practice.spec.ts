import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("import two files, resume a redraw, review the decisions offline and replay", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const uploads = page.getByRole("button", { name: "Upload", exact: true });
  const deckPicker = page.waitForEvent("filechooser");
  await uploads.first().click();
  await (
    await deckPicker
  ).setFiles({
    name: "Blue.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Deck\n7 Island\n\nSideboard\n7 Forest"),
  });
  await expect(page.getByLabel("Decklist", { exact: true })).toHaveValue(/Island/);
  const planPicker = page.waitForEvent("filechooser");
  await uploads.last().click();
  await (
    await planPicker
  ).setFiles({
    name: "Swap.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("[Burn]\n+7 Forest\n// private reminder\n-7 Island"),
  });
  await expect(page.getByLabel("Sideboard plan", { exact: true })).toHaveValue(/Forest/);
  await page.getByLabel("Hands", { exact: true }).fill("3");
  await page.getByRole("button", { name: "Start run" }).click();
  await expect(page.getByRole("heading", { name: "vs. Burn" })).toBeVisible();
  const first = await page.getByTestId("card-name").allTextContents();
  expect(first).toHaveLength(7);
  await page.getByLabel("Decision note").fill("Check <b>this</b> & that.");
  await page.getByRole("button", { name: "Mulligan", exact: true }).click();
  await expect(page.getByRole("button", { name: "Keep 6" })).toBeDisabled();
  await page.reload();
  await page.getByRole("button", { name: /^Bottom card 1/ }).click();
  await page.getByRole("button", { name: "Keep 6" }).click();
  await expect(page.getByText("Hand 2 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Keep 7" }).click();
  await expect(page.getByText("Hand 3 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Keep 7" }).click();
  await expect(page.getByRole("heading", { name: "Run review" })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export review" }).click();
  const html = readFileSync(await (await download).path(), "utf8");
  expect(html).not.toContain("<script");
  expect(html).not.toContain("private reminder");
  expect(html).toContain("data:image/webp;base64,");
  const offline = await context.newPage();
  await offline.setContent(html);
  await expect(offline.getByText("Post-board", { exact: true })).toHaveCount(2);
  await expect(offline.getByText("Pre-board", { exact: true })).toHaveCount(1);
  await expect(offline.getByText("Check <b>this</b> & that.")).toBeVisible();
  await expect(offline.getByText("7 Island", { exact: false }).first()).toBeVisible();
  await expect(offline.getByText("+7 Forest", { exact: false })).toBeVisible();
  await expect(offline.getByText(/Bottom 1/).first()).toBeVisible();
  await page.getByRole("button", { name: "Replay seed" }).click();
  await expect(page.getByRole("button", { name: "Keep 7" })).toBeVisible();
  expect(await page.getByTestId("card-name").allTextContents()).toEqual(first);
});

test("manual order, notes and a case-sensitive seed survive an export and a search", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByText("Advanced options", { exact: true }).click();
  await page.getByPlaceholder("Random").fill("mixed-Seed");
  await page.getByLabel("Manual order").fill("Control | play | 4");
  await page.getByRole("button", { name: "Start run" }).click();
  await expect(page.getByRole("heading", { name: "vs. Control" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mulligan", exact: true })).toHaveCount(0);
  const keep = page.getByRole("button", { name: "Keep 4" });
  await expect(keep).toBeDisabled();
  for (const index of [3, 1, 4]) {
    await page.getByRole("button", { name: new RegExp("^Bottom card " + index) }).click();
  }
  await keep.click();
  await expect(page.getByText("mixed-Seed", { exact: true })).toHaveCSS("text-transform", "none");
  await expect(page.getByText(/Bottom 3/)).toBeVisible();
  await page.getByRole("link", { name: "History" }).click();
  await page.getByLabel("Search runs").fill("mixed-seed");
  await page.getByRole("link", { name: "Reuse list" }).first().click();
  await expect(page.getByLabel("Decklist", { exact: true })).toHaveValue(/Swiftspear/);
  await expect(page.getByPlaceholder("Random")).toHaveValue("");
});

test("the setup page fits narrow and tablet screens", async ({ page }) => {
  await page.goto("/");
  for (const width of [320, 768, 1024, 1144]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("the default mix uses cached shares, responds to the plan and gives manual choices priority", async ({
  page,
}) => {
  await page.goto("/");
  const opponents = page.getByText("MTGDecks", { exact: true });
  await expect(opponents).toBeVisible();
  await opponents.click();
  await expect(page.getByText("Azorius Momo", { exact: true })).toBeVisible();
  await expect(page.getByText("30%", { exact: true })).toBeVisible();
  await page.getByLabel("Decklist", { exact: true }).fill("7 Island\n\nSideboard\n7 Forest");
  await page.getByLabel("Hands", { exact: true }).fill("10");
  await page.getByText("Advanced options", { exact: true }).click();
  await page.getByLabel("Choose hands before the run").check();
  const choose = page.getByRole("button", { name: "Choose hands", exact: true });
  await choose.click();
  const rows = page.locator(".pool-list button");
  await expect(rows.filter({ hasText: "Azorius Momo" })).toHaveCount(6);
  await expect(rows.filter({ hasText: "Jund Biotech" })).toHaveCount(3);
  await expect(rows.filter({ hasText: "Burn" })).toHaveCount(1);
  await page.getByText("Edit setup").click();
  await page.getByRole("button", { name: "Sideboard plan" }).click();
  await page
    .getByLabel("Sideboard plan", { exact: true })
    .fill("[UW Momo]\n+7 Forest\n-7 Island\n[Jund Biotech]\n+1 Forest\n-1 Island");
  await expect(page.getByText("2 of 3 matched", { exact: false })).toBeVisible();
  await page.getByLabel("Hands", { exact: true }).fill("12");
  await choose.click();
  await expect(rows.filter({ hasText: "UW Momo" })).toHaveCount(8);
  await expect(rows.filter({ hasText: "Jund Biotech" })).toHaveCount(4);
  await expect(rows.filter({ hasText: "Post-board" })).toHaveCount(8);
  await page.getByText("Edit setup").click();
  await page.getByText("Advanced options", { exact: true }).click();
  await page.getByLabel("Matchup mix").fill("Jund Biotech 100%");
  await choose.click();
  await expect(rows.filter({ hasText: "Jund Biotech" })).toHaveCount(12);
});
