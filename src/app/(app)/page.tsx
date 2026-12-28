import Link from "next/link";
import { requireUser } from "@/features/auth/session";

export default async function FeedPage() {
  await requireUser();

  return (
    <>
      <h1 className="text-2xl font-semibold">Listings</h1>
      <p className="mt-2 text-stone-700">
        Browsing is coming soon. You can already{" "}
        <Link href="/listings/new" className="text-brand underline">
          post an item
        </Link>
        .
      </p>
    </>
  );
}
