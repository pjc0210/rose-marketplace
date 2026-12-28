import Link from "next/link";
import { signOut } from "@/features/auth/actions";
import { requireUser } from "@/features/auth/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();

  return (
    <>
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 py-3">
          <Link href="/" className="font-semibold text-brand">
            Rose Marketplace
          </Link>
          <div className="flex min-w-0 items-center gap-4 text-sm">
            {user.role === "admin" && (
              <Link href="/admin/reports" className="py-2 underline">
                Reports
              </Link>
            )}
            <Link href="/listings/new" className="whitespace-nowrap py-2 underline">
              Sell
            </Link>
            <Link href="/my-listings" className="whitespace-nowrap py-2 underline">
              My listings
            </Link>
            <span className="hidden truncate text-stone-700 sm:inline">{user.name}</span>
            <form action={signOut}>
              <button className="whitespace-nowrap py-2 underline">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}
