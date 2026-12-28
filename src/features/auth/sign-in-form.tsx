"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { signIn, type SignInState } from "./actions";

const initialState: SignInState = { step: "email", email: "" };

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, initialState);

  const error = state.error && (
    <p role="alert" className="text-sm text-red-700">
      {state.error}
    </p>
  );

  if (state.step === "code") {
    return (
      <form key="code" action={action} className="flex flex-col gap-4">
        <p className="text-stone-700">
          We sent a 6-digit code to <strong>{state.email}</strong>.
        </p>
        <input type="hidden" name="email" value={state.email} />
        <TextField
          id="code"
          name="code"
          label="Code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          title="6 digits"
          autoFocus
          required
        />
        {error}
        <Button name="intent" value="verify" disabled={pending}>
          {pending ? "Checking…" : "Sign in"}
        </Button>
        {/* A plain link reloads the page, which resets the form. */}
        <a href="/login" className="text-center text-sm text-brand underline">
          Use a different email or get a new code
        </a>
      </form>
    );
  }

  return (
    <form key="email" action={action} className="flex flex-col gap-4">
      <TextField
        id="email"
        name="email"
        type="email"
        label="Rose-Hulman email"
        placeholder="you@rose-hulman.edu"
        autoComplete="email"
        defaultValue={state.email}
        required
      />
      {error}
      <Button disabled={pending}>{pending ? "Sending…" : "Email me a code"}</Button>
    </form>
  );
}
