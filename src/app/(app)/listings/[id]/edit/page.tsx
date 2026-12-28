import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/features/auth/session";
import { ListingForm } from "@/features/listings/listing-form";
import { getPhotoUrls } from "@/features/photos/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Edit listing | Rose Marketplace" };

export default async function EditListingPage({
  params,
}: PageProps<"/listings/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;

  const supabase = await createClient();
  const { data: listing } = await supabase
    .from("listings")
    .select("*, photos(storage_path), tags(name)")
    .eq("id", id)
    .order("position", { referencedTable: "photos" })
    .maybeSingle();

  // The database refuses the save anyway. This avoids showing a useless form.
  const canEdit =
    user.role === "admin" ||
    (listing?.seller_id === user.id && !["hidden", "removed"].includes(listing.status));
  if (!listing || !canEdit) notFound();

  const urls = await getPhotoUrls(listing.photos.map((photo) => photo.storage_path));

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">Edit listing</h1>
      <ListingForm
        listing={{
          ...listing,
          tags: listing.tags.map((tag) => tag.name),
          photos: listing.photos.map(({ storage_path }) => ({
            url: urls.get(storage_path) ?? "",
            value: storage_path,
          })),
        }}
      />
    </>
  );
}
