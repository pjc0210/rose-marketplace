// These skip the website and call Supabase directly, as an attacker could.
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { newEmail, readCode } from "./helpers";

const api = () =>
  createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });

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
