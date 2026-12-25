import { expect, type Page, test } from "@playwright/test";
import { clickMetaRow, noteCard, settle, waitForShell } from "./helpers";

// Visual regression baselines for the main surfaces, in Chromium and Firefox.
//
// Opt-in, because a screenshot only means something against known content:
//
//   bun run db:reset                       # the demo seed, nothing else
//   MEMOLIB6_VR=1 bunx playwright test visual
//
// After an intended visual change, look at the diff under tests/e2e/.results,
// then re-record with `--update-snapshots` and commit the new images.
// Baselines are per platform (the file names end in the OS), recorded on Linux.

const ENABLED = process.env.MEMOLIB6_VR === "1";

const SHOT = {
  animations: "disabled",
  caret: "hide",
  maxDiffPixelRatio: 0.01,
  fullPage: false,
} as const;

// Relative times ("3 minutes ago") depend on when the database was reset.
const volatile = (page: Page) => [
  page.locator(".note-card-meta"),
  page.locator(".note-card-metaline"),
  page.locator(".editor-meta-row").first(),
  page.locator(".statusbar"),
  page.locator(".trash-row .muted, .trash-row time"),
];

const SURFACES = ["All notes", "Pinned", "Starred", "All tags", "All attachments", "Trash"];

test.describe("visual regression", () => {
  test.skip(!ENABLED, "opt-in: set MEMOLIB6_VR=1 after a database reset");

  for (const label of SURFACES) {
    test(label, async ({ page }) => {
      await page.goto("/");
      await waitForShell(page);
      await clickMetaRow(page, label);
      await settle(page);
      await expect(page).toHaveScreenshot(`${label.toLowerCase().replace(/ /g, "-")}.png`, {
        ...SHOT,
        mask: volatile(page),
      });
    });
  }

  test("editor", async ({ page }) => {
    await page.goto("/");
    await waitForShell(page);
    await noteCard(page, "Shed: materials list").click();
    await page.waitForSelector(".cm-editor");
    await expect(page.locator(".cm-content")).toContainText("Materials");
    await settle(page);
    await expect(page).toHaveScreenshot("editor.png", { ...SHOT, mask: volatile(page) });
  });

  test("editor preview", async ({ page }) => {
    await page.goto("/");
    await waitForShell(page);
    await noteCard(page, "Shed: materials list").click();
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(page.locator(".editor-preview table")).toBeVisible();
    await page.mouse.move(700, 600); // off the button, so its tooltip closes
    await settle(page);
    await expect(page).toHaveScreenshot("editor-preview.png", { ...SHOT, mask: volatile(page) });
    await page.getByRole("button", { name: "Edit", exact: true }).click();
  });

  test("settings", async ({ page }) => {
    await page.goto("/settings");
    await waitForShell(page);
    await page.waitForSelector(".settings-page");
    await settle(page);
    await expect(page).toHaveScreenshot("settings.png", SHOT);
  });
});
