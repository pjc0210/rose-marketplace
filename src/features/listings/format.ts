import type { Tables } from "@/lib/supabase/database.types";

/** "like_new" becomes "Like new". */
export function label(value: string) {
  const words = value.replaceAll("_", " ");
  return words[0].toUpperCase() + words.slice(1);
}

export function formatPrice(cents: number) {
  if (cents === 0) return "Free";
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

export function describeStatus({
  status,
  expires_at,
}: Pick<Tables<"listings">, "status" | "expires_at">) {
  if (status === "sold") return "Sold";
  if (status === "hidden") return "Hidden while an admin reviews it";
  if (status === "removed") return "Removed by an admin";
  if (new Date(expires_at) < new Date()) return "Expired";
  return status === "pending" ? "Sale pending" : "For sale";
}

/** Uses campus time, because the server's clock is set to another time zone. */
export function formatDate(date: string | Date) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "America/Indiana/Indianapolis",
  });
}
