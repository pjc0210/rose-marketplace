import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { EnlargeablePhoto } from "@/components/ui/enlargeable-photo";
import { requireUser } from "@/features/auth/session";
import { describeStatus, formatDate } from "@/features/listings/format";
import { getPhotoUrls } from "@/features/photos/storage";
import { dismissReports, removeListing, restoreListing } from "@/features/reports/actions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Reports | Rose Marketplace" };

const DAY = 24 * 60 * 60 * 1000;

export default async function ReportsPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();

  const [reported, removed] = await Promise.all([getReported(), getRecentlyRemoved()]);
  const covers = [...reported, ...removed].flatMap(({ photos }) =>
    photos.map((photo) => photo.storage_path),
  );
  const urls = await getPhotoUrls(covers);

  return (
    <>
      <h1 className="text-2xl font-semibold">Reports</h1>

      <h2 className="mb-3 mt-6 text-lg font-semibold">Waiting for review</h2>
      {reported.length === 0 && <p className="text-stone-700">Nothing to review.</p>}
      <ul className="flex flex-col gap-3">
        {reported.map((listing) => (
          <Row
            key={listing.id}
            listing={listing}
            coverUrl={urls.get(listing.photos[0]?.storage_path)}
          >
            <p className="text-sm text-stone-600">
              {listing.status === "hidden"
                ? "Hidden from buyers until you decide"
                : describeStatus(listing)}
            </p>
            <ul className="my-2 flex flex-col gap-2">
              {listing.reports.map((report) => (
                <li key={report.id} className="border-l-2 border-stone-300 pl-3">
                  <p className="whitespace-pre-line wrap-anywhere">{report.reason}</p>
                  <p className="text-sm text-stone-600 wrap-anywhere">
                    {report.reporter.email}, {formatDate(report.created_on)}
                  </p>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-x-4">
              <form action={dismissReports.bind(null, listing.id)}>
                <button className="py-2 underline">
                  {listing.status === "hidden" ? "Dismiss and show again" : "Dismiss"}
                </button>
              </form>
              <form action={removeListing.bind(null, listing.id)}>
                <button className="py-2 text-red-700 underline">Remove listing</button>
              </form>
            </div>
          </Row>
        ))}
      </ul>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Recently removed</h2>
      {removed.length === 0 && (
        <p className="text-stone-700">Nothing was removed in the last 7 days.</p>
      )}
      <ul className="flex flex-col gap-3">
        {removed.map((listing) => (
          <Row
            key={listing.id}
            listing={listing}
            coverUrl={urls.get(listing.photos[0]?.storage_path)}
          >
            <p className="text-sm text-stone-600">
              Can be restored until{" "}
              {formatDate(new Date(Date.parse(listing.removed_at!) + 7 * DAY))}
            </p>
            <form action={restoreListing.bind(null, listing.id)}>
              <button className="py-2 underline">Restore</button>
            </form>
          </Row>
        ))}
      </ul>
    </>
  );
}

async function getReported() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listings")
    .select(
      `id, title, status, expires_at, photos(storage_path),
      seller:profiles!listings_seller_id_fkey(email),
      reports!inner(id, reason, created_on, reporter:profiles!reports_reporter_id_fkey(email))`,
    )
    .eq("photos.position", 0)
    .eq("reports.status", "open")
    .order("created_on", { referencedTable: "reports" })
    .order("created_on");
  if (error) throw new Error("Loading reports failed", { cause: error });
  return data;
}

async function getRecentlyRemoved() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listings")
    .select(
      `id, title, removed_at, photos(storage_path),
      seller:profiles!listings_seller_id_fkey(email)`,
    )
    .eq("photos.position", 0)
    .eq("status", "removed")
    .gt("removed_at", new Date(Date.now() - 7 * DAY).toISOString())
    .order("removed_at", { ascending: false });
  if (error) throw new Error("Loading removed listings failed", { cause: error });
  return data;
}

type RowProps = {
  listing: { id: string; title: string; seller: { email: string } };
  coverUrl?: string;
  children: ReactNode;
};

function Row({ listing: { id, title, seller }, coverUrl, children }: RowProps) {
  return (
    <li className="flex gap-4 rounded-lg border border-stone-200 bg-white p-3">
      <div className="relative size-24 shrink-0 rounded-lg bg-stone-200">
        {coverUrl && <EnlargeablePhoto src={coverUrl} alt={`Photo of ${title}`} />}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-medium">
          <Link href={`/listings/${id}`} className="hover:underline">
            {title}
          </Link>
        </h3>
        <p className="text-sm text-stone-600 wrap-anywhere">Posted by {seller.email}</p>
        {children}
      </div>
    </li>
  );
}
