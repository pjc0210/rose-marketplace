import { formatPrice } from "@/features/listings/format";

type Listing = { title: string; price_cents: number };

/** Links that open an already-written message to the seller. Nothing is sent. */
export function contactLinks(sellerEmail: string, listing: Listing, listingUrl: string) {
  const subject = `Rose Marketplace: ${listing.title}`;
  const message = [
    "Hi,",
    `I'm interested in your "${listing.title}" (${formatPrice(listing.price_cents)}) on Rose Marketplace. Is it still available?`,
    listingUrl,
    "Thanks!",
  ].join("\n\n");

  const to = encodeURIComponent(sellerEmail).replace("%40", "@");
  const encodedMessage = encodeURIComponent(message);
  return {
    email: `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodedMessage}`,
    teams: `https://teams.microsoft.com/l/chat/0/0?users=${to}&message=${encodedMessage}`,
  };
}
