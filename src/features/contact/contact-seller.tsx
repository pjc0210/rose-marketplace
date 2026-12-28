import { contactLinks } from "./links";

type Props = {
  sellerEmail: string;
  listing: { title: string; price_cents: number };
  listingUrl: string;
};

export function ContactSeller({ sellerEmail, listing, listingUrl }: Props) {
  const links = contactLinks(sellerEmail, listing, listingUrl);
  const linkStyle =
    "rounded-lg border border-brand px-4 py-3 text-center font-medium text-brand hover:bg-stone-100";

  return (
    <details>
      <summary className="cursor-pointer list-none rounded-lg bg-brand px-4 py-3 text-center font-medium text-white hover:bg-brand-dark [&::-webkit-details-marker]:hidden">
        I&apos;m interested
      </summary>
      <div className="mt-3 flex flex-col gap-3">
        <p className="text-sm text-stone-700">
          We&apos;ve written the first message for you. You can change it before sending.
        </p>
        <a href={links.email} className={linkStyle}>
          Open in email
        </a>
        <a href={links.teams} target="_blank" rel="noreferrer" className={linkStyle}>
          Open in Teams
        </a>
      </div>
    </details>
  );
}
