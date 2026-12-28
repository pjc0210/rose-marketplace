import { expect, test, type Page } from "@playwright/test";
import { newEmail, readCode } from "./helpers";

async function requestCode(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Rose-Hulman email").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
}

test("signed-out visitors see only the login page", async ({ page }) => {
  for (const path of ["/", "/listings/123", "/admin/reports"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/login");
  }
  await expect(page.getByText("Nothing is for sale yet.")).toHaveCount(0);
});

test("a new user signs up, stays signed in, and signs out", async ({ page }) => {
  const email = newEmail();
  await requestCode(page, email);
  await page.getByLabel("Code").fill(await readCode(email));
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByRole("heading", { name: "Listings" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Listings" })).toBeVisible();
  await page.goto("/login");
  await expect(page).toHaveURL("/");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page).toHaveURL("/login");
});

test("other email domains see a clear error", async ({ page }) => {
  await requestCode(page, "someone@gmail.com");
  await expect(page.getByText("Use your @rose-hulman.edu email.")).toBeVisible();
});

test("a wrong code is refused", async ({ page }) => {
  const email = newEmail();
  await requestCode(page, email);
  const wrong = (await readCode(email)) === "000000" ? "111111" : "000000";
  await page.getByLabel("Code").fill(wrong);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That code is wrong or has expired.")).toBeVisible();
});
