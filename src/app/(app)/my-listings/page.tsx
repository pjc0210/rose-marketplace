import type { Metadata } from "next";
import Link from "next/link";
import { EnlargeablePhoto } from "@/components/ui/enlargeable-photo";
import { requireUser } from "@/features/auth/session";
import { setListingStatus } from "@/features/listings/actions";
import { DeleteButton } from "@/features/listings/delete-button";
import { formatPrice } from "@/features/listings/format";
import { getPhotoUrls } from "@/features/photos/storage";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database.types";

export const metadata: Metadata = { title: "My listings | Rose Marketplace" };

export default async function MyListingsPage() {
  const user = await requireUser();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listings")
    .select("*, photos(storage_path)")
    .eq("seller_id", user.id)
    .eq("photos.position", 0)
    .order("created_on", { ascending: false });
  if (error) throw new Error("Loading your listings failed", { cause: error });

  const listings = data.map(({ photos, ...listing }) => ({
    ...listing,
    cover: photos[0]?.storage_path,
  }));
  const urls = await getPhotoUrls(listings.flatMap(({ cover }) => cover ?? []));

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">My listings</h1>
      {listings.length === 0 && (
        <p className="text-stone-700">
          You haven&apos;t posted anything yet.{" "}
          <Link href="/listings/new" className="text-brand underline">
            Sell an item
          </Link>
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {listings.map((listing) => (
          <ListingRow
            key={listing.id}
            listing={listing}
            coverUrl={listing.cover && urls.get(listing.cover)}
          />
        ))}
      </ul>
    </>
  );
}

const statusChoices = [
  { status: "active", label: "Mark as available" },
  { status: "pending", label: "Mark as pending" },
  { status: "sold", label: "Mark as sold" },
] as const;

type RowProps = { listing: Tables<"listings">; coverUrl?: string };

function ListingRow({ listing, coverUrl }: RowProps) {
  const { id, title, status } = listing;
  const canEdit = status !== "hidden" && status !== "removed";

  return (
    <li className="flex gap-4 rounded-lg border border-stone-200 bg-white p-3">
      <div className="relative size-24 shrink-0 rounded-lg bg-stone-200">
        {coverUrl && <EnlargeablePhoto src={coverUrl} alt={`Photo of ${title}`} />}
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-medium">{title}</h2>
        <p>{formatPrice(listing.price_cents)}</p>
        <p className="text-sm text-stone-600">{describeStatus(listing)}</p>
        {canEdit && (
          <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
            <Link href={`/listings/${id}/edit`} className="py-2 underline">
              Edit
            </Link>
            {statusChoices
              .filter((choice) => choice.status !== status)
              .map((choice) => (
                <form
                  key={choice.status}
                  action={setListingStatus.bind(null, id, choice.status)}
                >
                  <button className="py-2 underline">{choice.label}</button>
                </form>
              ))}
            <DeleteButton id={id} title={title} />
          </div>
        )}
      </div>
    </li>
  );
}

function describeStatus({ status, expires_at }: Tables<"listings">) {
  if (status === "sold") return "Sold";
  if (status === "hidden") return "Hidden while an admin reviews it";
  if (status === "removed") return "Removed by an admin";
  if (new Date(expires_at) < new Date()) return "Expired";
  return status === "pending" ? "Sale pending" : "For sale";
}
