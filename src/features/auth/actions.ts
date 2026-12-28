"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SignInState = {
  step: "email" | "code";
  email: string;
  error?: string;
};

// The database enforces this too. Checking here gives a clear message.
const ROSE_EMAIL = /^[^@\s]+@rose-hulman\.edu$/;

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function signIn(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const email = field(formData, "email").toLowerCase();

  if (!ROSE_EMAIL.test(email)) {
    return {
      step: "email",
      email,
      error: "Use your @rose-hulman.edu email. Other addresses can't sign in.",
    };
  }

  const supabase = await createClient();

  if (formData.get("intent") === "verify") {
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: field(formData, "code"),
      type: "email",
    });
    if (error) {
      return {
        step: "code",
        email,
        error: "That code is wrong or has expired. Try again or go back for a new one.",
      };
    }
    redirect("/");
  }

  const { error } = await supabase.auth.signInWithOtp({ email });
  if (error) {
    console.error("Sending a sign-in code failed:", error.code, error.message);
    return {
      step: "email",
      email,
      error:
        error.status === 429
          ? "A code was requested too recently. Wait a minute and try again."
          : "We couldn't send your code. Try again in a few minutes.",
    };
  }
  return { step: "code", email };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
