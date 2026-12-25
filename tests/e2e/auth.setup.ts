import { spawnSync } from "node:child_process";
import { expect, test as setup } from "@playwright/test";
import { STORAGE_STATE } from "../../playwright.config";
import { waitForStorage } from "./helpers";

// The account the specs sign in as. Created on the local stack if missing.
const EMAIL = process.env.MEMOLIB_E2E_EMAIL ?? "owner@example.com";
const PASSWORD = process.env.MEMOLIB_E2E_PASSWORD ?? "local-dev-password";

setup("sign in", async ({ page }) => {
  // On the local CLI stack, make sure the account exists; this fails
  // harmlessly when it already does. Other stacks create their own owner.
  if (!process.env.MEMOLIB_E2E_API_URL)
    spawnSync("bun", ["scripts/create-owner.ts", EMAIL, PASSWORD], { stdio: "ignore" });

  await page.goto("/");
  await expect(page.locator(".login-card")).toBeVisible();

  // A wrong password is refused and says so.
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toBeVisible();

  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator(".titlebar")).toBeVisible();
  await expect(page.locator(".tree-row").first()).toBeVisible();

  // The specs that upload files need Storage, which lags behind a reset.
  await waitForStorage(page);

  await page.screenshot({ path: "tests/e2e/.results/after-login.png" });
  await page.context().storageState({ path: STORAGE_STATE });
});
