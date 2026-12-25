import { expect, test } from "@playwright/test";
import {
  assetIdByName,
  clickMetaRow,
  isStored,
  logFailedRequests,
  noteCard,
  settle,
  waitForShell,
} from "./helpers";

test.beforeEach(({ page }) => logFailedRequests(page));

// A file attached to a memo, end to end: upload to the private bucket, shown
// from bytes fetched with the session token, opened through a short-lived
// signed link, and removed from Storage when the memo is deleted for good.

// A 2x2 red PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP8z8DAwMDAxAAGAA4HAQPyhN4RAAAAAElFTkSuQmCC",
  "base64",
);

test("a file can be attached, viewed, opened and is removed with its memo", async ({
  page,
}, info) => {
  const title = `e2e attach ${info.project.name} ${Date.now()}`;

  // Every upload, so the test knows the asset's id.
  const uploaded: string[] = [];
  page.on("request", (req) => {
    const m = req.url().match(/\/storage\/v1\/object\/assets\/([a-f0-9-]{36})$/);
    if (m?.[1] && req.method() === "POST") uploaded.push(m[1]);
  });

  await page.goto("/");
  await waitForShell(page);
  await page.getByRole("button", { name: /^New note/ }).click();
  const titleInput = page.locator(".editor-title-input");
  await titleInput.fill(title);
  await settle(page, 1200);

  // Attach.
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Attach file" }).first().click();
  await (await chooser).setFiles({ name: "Red Square.PNG", mimeType: "image/png", buffer: PNG });
  const toggle = page.locator(".memo-attach-toggle");
  await expect(toggle).toContainText("1");
  expect(uploaded).toHaveLength(1);
  const assetId = uploaded[0] as string;

  // The thumbnail is drawn from memory: no URL to the file is in the page.
  await toggle.click();
  const thumb = page.locator(".memo-attach-grid .thumb-img");
  await expect(thumb).toBeVisible();
  expect(await thumb.getAttribute("src")).toMatch(/^blob:/);
  expect(await thumb.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  // The detail panel shows the full image, also from memory.
  await page.locator(".memo-attach-grid .attach-card").click();
  const full = page.locator(".asset-detail-panel .asset-preview img");
  await expect(full).toBeVisible();
  expect(await full.getAttribute("src")).toMatch(/^blob:/);

  // "Open in new tab" goes through a signed link that carries its own token.
  const popup = page.waitForEvent("popup");
  await page
    .locator(".asset-detail-panel")
    .getByRole("button", { name: /Open in new tab/ })
    .click();
  const tab = await popup;
  await tab.waitForURL(/\/storage\/v1\/object\/sign\/assets\/.*token=/);
  await tab.close();

  // It survives a reload, so the row and the file both reached the server.
  await page.reload();
  await waitForShell(page);
  await noteCard(page, title).click();
  await expect(page.locator(".memo-attach-toggle")).toContainText("1");
  expect(await isStored(page, assetId)).toBe(true);

  // Trash the memo, then delete it for good: the stored file goes too.
  await page.getByRole("button", { name: "Move to Trash", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Move to Trash", exact: true })
    .click();
  await clickMetaRow(page, "Trash");
  const row = page.locator(".trash-row", { hasText: title });
  await expect(row).toBeVisible();
  expect(await isStored(page, assetId)).toBe(true);
  await row.getByRole("button", { name: "Delete forever" }).click();
  await page.getByRole("alertdialog").getByRole("button").last().click();
  await expect(row).toHaveCount(0);
  await expect.poll(() => isStored(page, assetId)).toBe(false);
});

// The smallest PDF a viewer will accept: one blank page.
const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n" +
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\n" +
    "trailer<</Root 1 0 R>>\n%%EOF\n",
);

test("attachments: drop upload, PDF preview, Markdown embed, All attachments view", async ({
  page,
}, info) => {
  const stamp = `${info.project.name} ${Date.now()}`;
  const title = `e2e files ${stamp}`;
  const imageName = `drop ${Date.now()}.png`;
  const pdfName = `doc ${Date.now()}.pdf`;

  const uploaded: string[] = [];
  page.on("request", (req) => {
    const m = req.url().match(/\/storage\/v1\/object\/assets\/([a-f0-9-]{36})$/);
    if (m?.[1] && req.method() === "POST") uploaded.push(m[1]);
  });

  await page.goto("/");
  await waitForShell(page);
  await page.getByRole("button", { name: /^New note/ }).click();
  await page.locator(".editor-title-input").fill(title);
  await settle(page, 1200);

  // Two files dropped on the editor at once.
  const transfer = await page.evaluateHandle(
    ({ png, pdf, imageName, pdfName }) => {
      const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes(png)], imageName, { type: "image/png" }));
      dt.items.add(new File([bytes(pdf)], pdfName, { type: "application/pdf" }));
      return dt;
    },
    { png: PNG.toString("base64"), pdf: PDF.toString("base64"), imageName, pdfName },
  );
  const host = page.locator(".editor-drop-host");
  await host.dispatchEvent("dragenter", { dataTransfer: transfer });
  await host.dispatchEvent("dragover", { dataTransfer: transfer });
  await host.dispatchEvent("drop", { dataTransfer: transfer });
  const toggle = page.locator(".memo-attach-toggle");
  await expect(toggle).toContainText("2");
  expect(uploaded).toHaveLength(2);

  // Cards in the grid are full cards, not collapsed strips (a Firefox bug in v1).
  await toggle.click();
  const cards = page.locator(".memo-attach-grid .attach-card");
  await expect(cards).toHaveCount(2);
  const heights: number[] = [];
  for (let i = 0; i < 2; i++) {
    const card = await cards.nth(i).boundingBox();
    const thumb = await cards.nth(i).locator(".attach-thumb").boundingBox();
    expect(card?.height ?? 0).toBeGreaterThanOrEqual(thumb?.height ?? 1);
    expect(card?.height ?? 0).toBeGreaterThan(100);
    heights.push(card?.height ?? 0);
  }
  expect(Math.abs((heights[0] ?? 0) - (heights[1] ?? 0))).toBeLessThanOrEqual(1);

  // The PDF previews in a frame, loaded through a signed link.
  await cards.filter({ hasText: "pdf" }).first().click();
  const frame = page.locator(".asset-detail-panel iframe.asset-preview-pdf");
  await expect(frame).toBeVisible();
  expect(await frame.getAttribute("src")).toMatch(/\/storage\/v1\/object\/sign\/assets\/.*token=/);
  await page.keyboard.press("Escape");

  await cards.filter({ hasText: "png" }).first().click();
  await expect(page.locator(".asset-detail-panel .asset-preview img")).toBeVisible();
  await page.keyboard.press("Escape");

  // An image referenced from the memo body renders in the preview.
  const imageId = await assetIdByName(page, imageName);
  await page.locator(".cm-content").click();
  await page.keyboard.type(`![embedded](memolib-asset:${imageId})`);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const embedded = page.getByRole("img", { name: "embedded" });
  await expect(embedded).toBeVisible();
  expect(await embedded.getAttribute("src")).toMatch(/^blob:/);
  expect(await embedded.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await settle(page, 1200);

  // All attachments lists both, with the image as a thumbnail.
  await clickMetaRow(page, "All attachments");
  const all = page.locator(".attachments-view .attach-card");
  await expect(all.filter({ hasText: imageName })).toBeVisible();
  await expect(all.filter({ hasText: pdfName })).toBeVisible();
  await expect(all.filter({ hasText: imageName }).locator(".thumb-img")).toBeVisible();

  // Clean up.
  await clickMetaRow(page, "All notes");
  await noteCard(page, title).click();
  await page.getByRole("button", { name: "Move to Trash", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Move to Trash", exact: true })
    .click();
  await clickMetaRow(page, "Trash");
  const row = page.locator(".trash-row", { hasText: title });
  await row.getByRole("button", { name: "Delete forever" }).click();
  await page.getByRole("alertdialog").getByRole("button").last().click();
  await expect(row).toHaveCount(0);
  for (const id of uploaded) await expect.poll(() => isStored(page, id)).toBe(false);
});
