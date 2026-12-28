import { expect, type Page } from "@playwright/test";

const MAILPIT = "http://127.0.0.1:54324";

export const newEmail = () => `test-${crypto.randomUUID()}@rose-hulman.edu`;

/** Local emails are never sent. Mailpit catches them. */
export async function readCode(email: string) {
  let code: string | undefined;
  await expect(async () => {
    const search = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
    ).then((r) => r.json());
    const message = await fetch(
      `${MAILPIT}/api/v1/message/${search.messages[0].ID}`,
    ).then((r) => r.json());
    code = message.Text.match(/\b\d{6}\b/)?.[0];
    expect(code).toBeTruthy();
  }).toPass({ timeout: 10_000 });
  return code!;
}

export async function requestCode(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Rose-Hulman email").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
}

export async function signIn(page: Page, email: string) {
  await requestCode(page, email);
  await page.getByLabel("Code").fill(await readCode(email));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Listings" })).toBeVisible();
}
