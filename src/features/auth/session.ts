import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** The signed-in user's profile, or null. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, email, name, role")
    .eq("id", data.claims.sub)
    .maybeSingle();
  if (error) throw new Error("Could not load your profile", { cause: error });
  return profile;
});

/** Call this in every signed-in page. Layouts don't re-run on navigation. */
export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}
