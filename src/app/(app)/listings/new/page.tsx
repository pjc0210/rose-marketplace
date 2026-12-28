import type { Metadata } from "next";
import { requireUser } from "@/features/auth/session";
import { ListingForm } from "@/features/listings/listing-form";

export const metadata: Metadata = { title: "Sell an item | Rose Marketplace" };

export default async function NewListingPage() {
  await requireUser();

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">Sell an item</h1>
      <ListingForm />
    </>
  );
}
