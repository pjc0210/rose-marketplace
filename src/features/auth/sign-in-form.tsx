"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { sendCode, verifyCode } from "./actions";

export function SignInForm() {
  const [state, action, pending] = useActionState(sendCode, {
    email: "",
    sent: false,
  });

  if (state.sent) return <CodeForm email={state.email} />;

  return (
    <form action={action} className="flex flex-col gap-4">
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
      <ErrorMessage>{state.error}</ErrorMessage>
      <Button disabled={pending}>{pending ? "Sending…" : "Email me a code"}</Button>
    </form>
  );
}

function CodeForm({ email }: { email: string }) {
  const [error, action, pending] = useActionState(
    verifyCode.bind(null, email),
    undefined,
  );

  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-stone-700">
        We sent a 6-digit code to <strong>{email}</strong>.
      </p>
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
      <ErrorMessage>{error}</ErrorMessage>
      <Button disabled={pending}>{pending ? "Checking…" : "Sign in"}</Button>
      {/* A plain link reloads the page, which resets the form. */}
      <a href="/login" className="text-center text-sm text-brand underline">
        Use a different email or get a new code
      </a>
    </form>
  );
}

function ErrorMessage({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-red-700">
      {children}
    </p>
  );
}
