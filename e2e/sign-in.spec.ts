import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const MAILPIT = "http://127.0.0.1:54324";

const newEmail = () => `test-${crypto.randomUUID()}@rose-hulman.edu`;

/** Local emails are never sent. Mailpit catches them. */
async function readCode(email: string) {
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

async function requestCode(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Rose-Hulman email").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
}

const api = () =>
  createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });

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

// These skip the website and call Supabase directly, as an attacker could.
test("the auth API refuses other email domains", async () => {
  const { error } = await api().auth.signInWithOtp({ email: `x-${crypto.randomUUID()}@gmail.com` });
  expect(error).toBeTruthy();
});

test("nobody can claim someone else's address with a password", async () => {
  const email = newEmail();
  const password = "attacker-password-1";

  const signUp = await api().auth.signUp({ email, password });
  expect(signUp.error).toBeNull();
  expect(signUp.data.session).toBeNull();

  // The real owner then verifies the address with the emailed code.
  const owner = await api().auth.verifyOtp({ email, token: await readCode(email), type: "email" });
  expect(owner.data.session).toBeTruthy();

  const attacker = await api().auth.signInWithPassword({ email, password });
  expect(attacker.data.session).toBeNull();
  expect(attacker.error).toBeTruthy();
});

test("the data API gives signed-out visitors nothing", async () => {
  for (const table of ["profiles", "listings", "photos", "tags", "listing_tags", "reports"]) {
    const { data, error } = await api().from(table).select("*");
    expect(data, table).toBeNull();
    expect(error, table).toBeTruthy();
  }
});
