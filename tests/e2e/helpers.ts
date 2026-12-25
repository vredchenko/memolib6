import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

// Where the Supabase APIs are. The local CLI stack by default; set this to
// the app's own URL to test the quick-start stack, which serves both.
export const API = process.env.MEMOLIB_E2E_API_URL ?? "http://127.0.0.1:54321";

/** The publishable key the app itself uses, from the repo's `.env`. */
function publishableKey(): string {
  if (process.env.MEMOLIB_E2E_KEY) return process.env.MEMOLIB_E2E_KEY;
  const env = readFileSync(".env", "utf8");
  return env.match(/^VITE_SUPABASE_PUBLISHABLE_KEY=(.*)$/m)?.[1]?.trim() ?? "";
}

/** Headers for calling Supabase directly as the user signed in on the page. */
async function sessionHeaders(page: Page): Promise<Record<string, string>> {
  const token = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => /^sb-.*-auth-token$/.test(k));
    return JSON.parse(localStorage.getItem(key ?? "") ?? "{}").access_token as string;
  });
  return { apikey: publishableKey(), Authorization: `Bearer ${token}` };
}

/** Whether a file with this id is still in the bucket, asked as the signed-in user. */
export async function isStored(page: Page, id: string): Promise<boolean> {
  const headers = await sessionHeaders(page);
  // A fresh request each time: the browser would answer from its cache.
  const res = await page.request.get(`${API}/storage/v1/object/authenticated/assets/${id}`, {
    headers,
  });
  return res.ok();
}

/**
 * Waits until Storage can reach its database. For about half a minute after
 * `supabase db reset` it answers every request with 544 (database timeout),
 * so a run started straight after a reset would fail its first upload.
 */
export async function waitForStorage(page: Page) {
  const headers = await sessionHeaders(page);
  const deadline = Date.now() + 90_000;
  for (;;) {
    const res = await page.request.post(`${API}/storage/v1/object/list/assets`, {
      headers,
      data: { prefix: "", limit: 1 },
    });
    if (res.ok()) return;
    if (Date.now() > deadline) throw new Error(`Storage is not ready: ${res.status()}`);
    await page.waitForTimeout(1000);
  }
}

/** The id of the asset with this file name. */
export async function assetIdByName(page: Page, name: string): Promise<string> {
  const headers = await sessionHeaders(page);
  const res = await page.request.get(
    `${API}/rest/v1/assets?select=id&name=eq.${encodeURIComponent(name)}`,
    { headers },
  );
  const rows = (await res.json()) as { id: string }[];
  if (!rows[0]) throw new Error(`no asset named ${name}`);
  return rows[0].id;
}

/** Deletes a tag by name, for cleaning up after a test. */
export async function purgeTag(page: Page, name: string) {
  const headers = await sessionHeaders(page);
  await page.request.delete(`${API}/rest/v1/tags?name=eq.${encodeURIComponent(name)}`, {
    headers,
  });
}

/**
 * Prints every failed API response of a test, so a failure in CI says what
 * the server answered and not only which element never appeared.
 */
export function logFailedRequests(page: Page) {
  page.on("response", async (res) => {
    if (res.status() < 400 || !/\/(rest|auth|storage)\/v1\//.test(res.url())) return;
    const body = (await res.text().catch(() => "")).slice(0, 300);
    console.log(`[api ${res.status()}] ${res.request().method()} ${res.url()} ${body}`);
  });
}

/** Waits until the app is past the boot screen and the shell is drawn. */
export async function waitForShell(page: Page) {
  await page.waitForSelector(".titlebar", { state: "visible", timeout: 30_000 });
  await page.waitForSelector(".tree-row", { state: "visible", timeout: 30_000 });
}

/** Clicks a top-level sidebar row (All notes, Pinned, Starred, Trash, …). */
export async function clickMetaRow(page: Page, label: string) {
  await page.locator(".sidebar .tree-row", { hasText: label }).first().click();
}

/** The note-list card with the given title. */
export function noteCard(page: Page, title: string) {
  return page.locator(".note-card", { hasText: title });
}

/** Lets debounced saves and the network settle. */
export async function settle(page: Page, ms = 300) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(ms);
}
