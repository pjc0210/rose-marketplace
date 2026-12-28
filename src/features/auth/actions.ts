"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SendCodeState = { email: string; sent: boolean; error?: string };

// The database enforces this too. Checking here gives a clear message.
const ROSE_EMAIL = /^[^@\s]+@rose-hulman\.edu$/;

export async function sendCode(
  _previous: SendCodeState,
  formData: FormData,
): Promise<SendCodeState> {
  const email = String(formData.get("email")).trim().toLowerCase();

  if (!ROSE_EMAIL.test(email)) {
    return {
      email,
      sent: false,
      error: "Use your @rose-hulman.edu email. Other addresses can't sign in.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email });
  if (error) {
    console.error("Sending a sign-in code failed:", error.code, error.message);
    return {
      email,
      sent: false,
      error:
        error.status === 429
          ? "A code was requested too recently. Wait a minute and try again."
          : "We couldn't send your code. Try again in a few minutes.",
    };
  }

  return { email, sent: true };
}

/** Signs the user in, or returns an error message. */
export async function verifyCode(
  email: string,
  _previous: string | undefined,
  formData: FormData,
) {
  const token = String(formData.get("code")).trim();

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    return "That code is wrong or has expired. Try again or go back for a new one.";
  }

  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
