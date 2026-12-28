import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInForm } from "@/features/auth/sign-in-form";
import { getUser } from "@/features/auth/session";

export const metadata: Metadata = { title: "Sign in | Rose Marketplace" };

export default async function LoginPage() {
  if (await getUser()) redirect("/");

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
      <div>
        <h1 className="text-2xl font-semibold">Rose Marketplace</h1>
        <p className="mt-1 text-stone-700">
          Sign in with your Rose-Hulman email to buy and sell on campus.
        </p>
      </div>
      <SignInForm />
    </main>
  );
}
