import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnlargeablePhoto } from "@/components/ui/enlargeable-photo";
import { requireUser } from "@/features/auth/session";
import { ContactSeller } from "@/features/contact/contact-seller";
import { describeStatus, formatPrice, label } from "@/features/listings/format";
import { getPhotoUrls } from "@/features/photos/storage";
import { ReportForm } from "@/features/reports/report-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Listing | Rose Marketplace" };

export default async function ListingPage({ params }: PageProps<"/listings/[id]">) {
  const user = await requireUser();
  const { id } = await params;

  const supabase = await createClient();
  const { data: listing } = await supabase
    .from("listings")
    .select(
      `*, photos(storage_path), tags(name), reports(id),
      seller:profiles!listings_seller_id_fkey(name, email)`,
    )
    .eq("id", id)
    .eq("reports.reporter_id", user.id)
    .order("position", { referencedTable: "photos" })
    .maybeSingle();
  if (!listing) notFound();

  const { title, seller } = listing;
  const urls = await getPhotoUrls(listing.photos.map((photo) => photo.storage_path));
  const photoUrls = [...urls.values()];

  const requestHeaders = await headers();
  const site = `${requestHeaders.get("x-forwarded-proto") ?? "http"}://${requestHeaders.get("host")}`;

  return (
    <article className="grid gap-6 md:grid-cols-2">
      <ul className="grid grid-cols-4 content-start gap-2">
        {photoUrls.map((url, index) => (
          <li key={url} className="relative aspect-square first:col-span-4">
            <EnlargeablePhoto src={url} alt={`Photo ${index + 1} of ${title}`} />
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold wrap-anywhere">{title}</h1>
          <p className="mt-1 text-xl">{formatPrice(listing.price_cents)}</p>
          <p className="text-stone-600">{describeStatus(listing)}</p>
        </div>
        <p className="whitespace-pre-line wrap-anywhere">{listing.description}</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-stone-600">Category</dt>
          <dd>{label(listing.category)}</dd>
          <dt className="text-stone-600">Condition</dt>
          <dd>{label(listing.condition)}</dd>
          <dt className="text-stone-600">Tags</dt>
          <dd className="flex flex-wrap gap-x-3">
            {listing.tags.map(({ name }) => (
              <Link key={name} href={`/?tags=${encodeURIComponent(name)}`} className="underline">
                {name}
              </Link>
            ))}
          </dd>
          <dt className="text-stone-600">Seller</dt>
          <dd className="wrap-anywhere">
            {seller.name} ({seller.email})
          </dd>
        </dl>
        {listing.seller_id === user.id ? (
          <Link href="/my-listings" className="py-2 text-brand underline">
            This is your listing. Manage it in My listings.
          </Link>
        ) : (
          listing.status !== "sold" && (
            <>
              <ContactSeller
                sellerEmail={seller.email}
                listing={listing}
                listingUrl={`${site}/listings/${id}`}
              />
              <ReportForm listingId={id} alreadyReported={listing.reports.length > 0} />
            </>
          )
        )}
      </div>
    </article>
  );
}
