import { requireUser } from "@/features/auth/session";

export default async function FeedPage() {
  await requireUser();

  return (
    <>
      <h1 className="text-2xl font-semibold">Listings</h1>
      <p className="mt-2 text-stone-700">Nothing is for sale yet.</p>
    </>
  );
}
