import { expect, test } from "@playwright/test";
import { clickMetaRow, noteCard, settle, waitForShell } from "./helpers";

// The life of a memo, end to end against the real database: create, edit,
// reload, pin, move to Trash, delete for good. Each run uses its own title,
// so the spec does not depend on the demo seed and cleans up after itself.

test("a memo can be created, edited, pinned, trashed and deleted", async ({ page }, info) => {
  const title = `e2e ${info.project.name} ${Date.now()}`;
  const body = "Written by the end-to-end test.";

  await page.goto("/");
  await waitForShell(page);

  // Create.
  await page.getByRole("button", { name: /^New note/ }).click();
  const titleInput = page.locator(".editor-title-input");
  await expect(titleInput).toHaveValue("Untitled");
  await titleInput.fill(title);
  await page.locator(".cm-content").click();
  await page.keyboard.type(body);
  await titleInput.focus(); // blur the editor, which flushes the pending save
  await settle(page, 1200);

  // Both title and body survive a reload, so they reached the database.
  await page.reload();
  await waitForShell(page);
  await noteCard(page, title).click();
  await expect(page.locator(".editor-title-input")).toHaveValue(title);
  await expect(page.locator(".cm-content")).toContainText(body);

  // Pin, and find it under Pinned.
  await page.getByRole("button", { name: "Pin", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unpin", exact: true })).toBeVisible();
  await clickMetaRow(page, "Pinned");
  await expect(noteCard(page, title)).toBeVisible();

  // Move to Trash.
  await noteCard(page, title).click();
  await page.getByRole("button", { name: "Move to Trash", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Move to Trash", exact: true })
    .click();
  await clickMetaRow(page, "All notes");
  await expect(noteCard(page, title)).toHaveCount(0);

  // It is in the Trash, also after a reload.
  await page.reload();
  await waitForShell(page);
  await clickMetaRow(page, "Trash");
  const row = page.locator(".trash-row", { hasText: title });
  await expect(row).toBeVisible();

  // Delete for good.
  await row.getByRole("button", { name: "Delete forever" }).click();
  await page.getByRole("alertdialog").getByRole("button").last().click();
  await expect(row).toHaveCount(0);
  await page.reload();
  await waitForShell(page);
  await clickMetaRow(page, "Trash");
  await expect(page.locator(".trash-row", { hasText: title })).toHaveCount(0);
});

test("a seeded memo opens with its body", async ({ page }) => {
  await page.goto("/");
  await waitForShell(page);
  const card = noteCard(page, "Welcome to memolib6");
  test.skip((await card.count()) === 0, "demo seed not loaded");
  await card.click();
  // Hydrate leaves bodies out; the body is fetched when the memo is opened.
  await expect(page.locator(".cm-content")).toContainText("This is demo content");
});
