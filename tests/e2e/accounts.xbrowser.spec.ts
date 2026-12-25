import { expect, type Page, test } from "@playwright/test";
import { noteCard, settle, waitForShell } from "./helpers";

// Two accounts in one browser, one after the other: a new account starts
// with an empty library, neither sees the other's memos, and an account can
// delete itself.

// Start signed out, not as the owner the other specs share.
test.use({ storageState: { cookies: [], origins: [] } });

const OWNER_EMAIL = process.env.MEMOLIB_E2E_EMAIL ?? "owner@example.com";
const OWNER_PASSWORD = process.env.MEMOLIB_E2E_PASSWORD ?? "local-dev-password";

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await waitForShell(page);
  // Signing out happens on the settings page, and the address stays there.
  await page.goto("/");
  await waitForShell(page);
}

async function openAbout(page: Page) {
  await page.goto("/settings");
  await waitForShell(page);
  await page.locator(".settings-tabs button", { hasText: "About" }).click();
}

async function signOut(page: Page) {
  await openAbout(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.locator(".login-card")).toBeVisible();
}

test("sign up, stay separate from another account, delete the account", async ({ page }, info) => {
  const email = `e2e-${info.project.name}-${Date.now()}@example.com`;
  const password = "a-long-enough-password";
  const title = `private to ${email}`;

  // Sign up. The account is signed in straight away.
  await page.goto("/");
  await expect(page.locator(".login-card")).toBeVisible();
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await waitForShell(page);

  // A new library is empty: none of the owner's demo memos or folders.
  await expect(page.locator(".note-card")).toHaveCount(0);
  await expect(page.locator(".sidebar .tree-row", { hasText: "Projects" })).toHaveCount(0);

  // It works: a memo can be written, pinned, and is there after a reload.
  await page.getByRole("button", { name: /^New note/ }).click();
  await page.locator(".editor-title-input").fill(title);
  await settle(page, 1200);
  await page.getByRole("button", { name: "Pin", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unpin", exact: true })).toBeVisible();
  await page.reload();
  await waitForShell(page);
  await expect(noteCard(page, title)).toBeVisible();
  const memoUrl = await (async () => {
    await noteCard(page, title).click();
    await expect(page).toHaveURL(/\/memo\//);
    return new URL(page.url()).pathname;
  })();

  // The owner sees the demo library and not the new account's memo, not
  // even by its direct link.
  await signOut(page);
  await signIn(page, OWNER_EMAIL, OWNER_PASSWORD);
  await expect(noteCard(page, "Flatbread")).toBeVisible();
  await expect(noteCard(page, title)).toHaveCount(0);
  await page.goto(memoUrl);
  await waitForShell(page);
  await expect(page.locator(".editor-title-input")).toHaveCount(0);

  // Back as the new account: its memo is still there, and nothing of the
  // owner's has leaked into it.
  await signOut(page);
  await signIn(page, email, password);
  await expect(noteCard(page, title)).toBeVisible();
  await expect(noteCard(page, "Flatbread")).toHaveCount(0);

  // Delete the account. It is signed out, and the login no longer works.
  await openAbout(page);
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete account" }).click();
  await expect(page.locator(".login-card")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
});
