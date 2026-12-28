"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";

export type ReportState = { sent: boolean; error?: string };

export async function reportListing(
  listingId: string,
  _previous: ReportState,
  formData: FormData,
): Promise<ReportState> {
  await requireUser();

  const reason = String(formData.get("reason") ?? "").trim();
  if (!reason || reason.length > 500) {
    return { sent: false, error: "Tell us what's wrong, in up to 500 characters." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("reports")
    .insert({ listing_id: listingId, reason });

  const alreadyReported = error?.code === "23505";
  if (error && !alreadyReported) {
    console.error("Reporting a listing failed:", error.code, error.message);
    return {
      sent: false,
      error: "We couldn't send your report. The listing may no longer be available.",
    };
  }
  return { sent: true };
}

// The database refuses these three for anyone who isn't an admin.

export async function dismissReports(listingId: string) {
  await moderate("dismiss_reports", listingId);
}

export async function removeListing(listingId: string) {
  await moderate("remove_listing", listingId);
}

export async function restoreListing(listingId: string) {
  await moderate("restore_listing", listingId);
}

async function moderate(
  action: "dismiss_reports" | "remove_listing" | "restore_listing",
  listingId: string,
) {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc(action, { p_listing_id: listingId });
  if (error) throw new Error(`Admin action failed: ${action}`, { cause: error });
  revalidatePath("/admin/reports");
}
