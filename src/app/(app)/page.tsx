import Image from "next/image";
import Link from "next/link";
import { requireUser } from "@/features/auth/session";
import { FilterForm } from "@/features/listings/filter-form";
import { formatPrice } from "@/features/listings/format";
import { parseFilters, searchListings } from "@/features/listings/search";

export default async function FeedPage({ searchParams }: PageProps<"/">) {
  await requireUser();
  const params = await searchParams;
  const filters = parseFilters(params);
  const { listings, hasNextPage } = await searchListings(filters);

  function pageLink(page: number) {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(params)) {
      if (value) query.set(name, String(value));
    }
    query.set("page", String(page));
    return `/?${query}`;
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Listings</h1>
      <FilterForm filters={filters} />
      {listings.length === 0 && (
        <p className="text-stone-700">Nothing found. Try fewer filters or other words.</p>
      )}
      <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
        {listings.map(({ id, title, price_cents, status, coverUrl }) => (
          <li key={id}>
            <Link href={`/listings/${id}`} className="group block">
              <div className="relative aspect-square overflow-hidden rounded-lg bg-stone-200">
                {coverUrl && (
                  <Image src={coverUrl} alt="" fill unoptimized className="object-cover" />
                )}
                {status !== "active" && (
                  <span className="absolute left-2 top-2 rounded bg-stone-900 px-2 py-1 text-xs font-medium text-white">
                    {status === "sold" ? "Sold" : "Pending"}
                  </span>
                )}
              </div>
              <h2 className="mt-2 truncate font-medium group-hover:underline">{title}</h2>
              <p>{formatPrice(price_cents)}</p>
            </Link>
          </li>
        ))}
      </ul>
      <nav aria-label="Pages" className="mt-8 flex justify-between">
        {filters.page > 1 && (
          <Link href={pageLink(filters.page - 1)} className="py-2 underline">
            Newer
          </Link>
        )}
        {hasNextPage && (
          <Link href={pageLink(filters.page + 1)} className="ml-auto py-2 underline">
            Older
          </Link>
        )}
      </nav>
    </>
  );
}
