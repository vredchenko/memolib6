import { expect, type Page, test } from "@playwright/test";
import { clickMetaRow, noteCard, purgeTag, settle, waitForShell } from "./helpers";

// The rest of the feature list, against the real database: folders, drag and
// drop, tags, starring, search, settings and deep links. Everything a test
// creates has a unique name and is deleted again at the end of that test.

const SEED = {
  flatbread: "a0000000-0000-4000-8000-000000000008",
  reading: "d0000000-0000-4000-8000-000000000002",
};

function treeRow(page: Page, label: string) {
  return page.locator(".sidebar .tree-row", { hasText: label });
}

async function pickMenuItem(page: Page, label: string) {
  await page.locator("[role='menu']").getByText(label, { exact: true }).click();
}

/** Deletes one Trash row for good. */
async function deleteForever(page: Page, text: string) {
  await clickMetaRow(page, "Trash");
  const row = page.locator(".trash-row", { hasText: text }).first();
  await row.getByRole("button", { name: "Delete forever" }).click();
  await page.getByRole("alertdialog").getByRole("button").last().click();
  await expect(page.locator(".trash-row", { hasText: text })).toHaveCount(0);
}

test("folders: create, rename, nest, drag a memo in, trash with contents", async ({
  page,
}, info) => {
  const stamp = `${info.project.name} ${Date.now()}`;
  const folder = `e2e folder ${stamp}`;
  const sub = `e2e sub ${stamp}`;
  const memo = `e2e moved ${stamp}`;

  await page.goto("/");
  await waitForShell(page);

  // Create a top-level folder; it opens in rename mode.
  await page.getByRole("button", { name: "New top-level folder" }).click();
  const rename = page.locator(".sidebar .tree-row input");
  await expect(rename).toBeFocused();
  await rename.fill(folder);
  await rename.press("Enter");
  await expect(treeRow(page, folder)).toBeVisible();

  // A subfolder, from the context menu.
  await treeRow(page, folder).click({ button: "right" });
  await pickMenuItem(page, "New subfolder");
  await expect(rename).toBeFocused();
  await rename.fill(sub);
  await rename.press("Enter");
  await expect(treeRow(page, sub)).toBeVisible();

  // A memo made in All notes, then dragged onto the subfolder.
  await clickMetaRow(page, "All notes");
  await page.getByRole("button", { name: /^New note/ }).click();
  await page.locator(".editor-title-input").fill(memo);
  await settle(page, 1200);
  await noteCard(page, memo).dragTo(treeRow(page, sub));
  await settle(page);

  // Names and nesting survive a reload.
  await page.reload();
  await waitForShell(page);
  await expect(treeRow(page, folder)).toBeVisible();
  if (!(await treeRow(page, sub).isVisible())) {
    await treeRow(page, folder).locator(".tree-chevron").click();
  }
  await treeRow(page, sub).click();
  await expect(noteCard(page, memo)).toBeVisible();

  // Trashing the outer folder takes the subfolder and the memo with it.
  await treeRow(page, folder).click({ button: "right" });
  await pickMenuItem(page, "Delete folder");
  await page.getByRole("alertdialog").getByRole("button").last().click();
  await expect(treeRow(page, folder)).toHaveCount(0);
  await expect(treeRow(page, sub)).toHaveCount(0);
  await clickMetaRow(page, "All notes");
  await expect(noteCard(page, memo)).toHaveCount(0);

  // Deleting the folder for good removes everything that was in it.
  await deleteForever(page, folder);
  await page.reload();
  await waitForShell(page);
  await clickMetaRow(page, "Trash");
  await expect(page.locator(".trash-row", { hasText: stamp })).toHaveCount(0);
});

test("tags and stars: tag a memo, find it under the tag, star it", async ({ page }, info) => {
  const stamp = `${info.project.name} ${Date.now()}`;
  const memo = `e2e tagged ${stamp}`;
  const tag = `e2e-${Date.now()}`;

  await page.goto("/");
  await waitForShell(page);
  await page.getByRole("button", { name: /^New note/ }).click();
  await page.locator(".editor-title-input").fill(memo);
  await settle(page, 1200);

  // A new tag is created by typing its name.
  await page.locator(".editor-add-tag").click();
  await page.getByPlaceholder("Add tag…").fill(tag);
  await page.getByPlaceholder("Add tag…").press("Enter");
  await expect(page.locator(".editor-tags-bar")).toContainText(tag);

  await page.getByRole("button", { name: "Star", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unstar", exact: true })).toBeVisible();
  await settle(page);

  await page.reload();
  await waitForShell(page);
  await clickMetaRow(page, "Starred");
  await expect(noteCard(page, memo)).toBeVisible();
  await clickMetaRow(page, "All tags");
  await expect(page.getByRole("button", { name: new RegExp(`^${tag}`) })).toBeVisible();

  // Clean up: the memo, then the tag.
  await clickMetaRow(page, "All notes");
  await noteCard(page, memo).click();
  await page.getByRole("button", { name: "Move to Trash", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Move to Trash", exact: true })
    .click();
  await deleteForever(page, memo);
  await purgeTag(page, tag);
});

test("search narrows the list to matching titles", async ({ page }) => {
  await page.goto("/");
  await waitForShell(page);
  const search = page.locator(".tb-search input[data-search]");
  await search.fill("flatbread");
  await expect(noteCard(page, "Flatbread")).toBeVisible();
  await expect(noteCard(page, "Router settings")).toHaveCount(0);
  await search.fill("");
  await expect(noteCard(page, "Router settings")).toBeVisible();
});

test("search finds words in memo bodies and shows where", async ({ page }) => {
  await page.goto("/");
  await waitForShell(page);
  const search = page.locator(".tb-search input[data-search]");

  // "yoghurt" is in the Flatbread recipe's body and in no title or tag.
  await search.fill("yoghurt");
  const card = noteCard(page, "Flatbread");
  await expect(card).toBeVisible();
  await expect(card.locator(".note-card-hit mark")).toHaveText("yoghurt");
  await expect(page.locator(".note-card")).toHaveCount(1);

  // The start of a word is enough, and so is another form of it.
  await search.fill("blister");
  await expect(noteCard(page, "Flatbread").locator(".note-card-hit mark")).toHaveText("blistered");

  // A word that is nowhere empties the list.
  await search.fill("zzz-no-such-word");
  await expect(page.locator(".note-card")).toHaveCount(0);

  await search.fill("");
  await expect(noteCard(page, "Router settings")).toBeVisible();
  await expect(page.locator(".note-card-hit")).toHaveCount(0);
});

test("deep links open a memo, a folder and settings directly", async ({ page }) => {
  await page.goto(`/memo/${SEED.flatbread}`);
  await waitForShell(page);
  await expect(page.locator(".editor-title-input")).toHaveValue("Flatbread");
  await expect(page.locator(".cm-content")).toContainText("300 g plain flour");

  await page.goto(`/dir/${SEED.reading}`);
  await waitForShell(page);
  await expect(noteCard(page, "Books to read")).toBeVisible();
  await expect(noteCard(page, "Flatbread")).toHaveCount(0);

  await page.goto("/settings");
  await waitForShell(page);
  await expect(page.locator(".settings-page")).toBeVisible();
});

test("settings: every tab renders and the theme choice persists", async ({ page }) => {
  await page.goto("/settings");
  await waitForShell(page);
  const tabs = page.locator(".settings-tabs button");
  const count = await tabs.count();
  expect(count).toBeGreaterThan(3);
  for (let i = 0; i < count; i++) {
    await tabs.nth(i).click();
    await expect(page.locator(".settings-body")).not.toBeEmpty();
  }

  await tabs.first().click();
  const before = await page.evaluate(() => document.documentElement.dataset.theme ?? "");
  const target = before === "library" ? "Engineering" : "Library";
  await page.locator(".settings-body").getByText(target, { exact: true }).first().click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
    .toBe(target.toLowerCase());
  await page.reload();
  await waitForShell(page);
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(
    target.toLowerCase(),
  );

  // Put it back, so other specs see the theme they expect.
  const original =
    before === "engineering" ? "Engineering" : before === "library" ? "Library" : "Default";
  await page.locator(".settings-body").getByText(original, { exact: true }).first().click();
  await settle(page);
});
