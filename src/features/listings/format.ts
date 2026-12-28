/** "like_new" becomes "Like new". */
export function label(value: string) {
  const words = value.replaceAll("_", " ");
  return words[0].toUpperCase() + words.slice(1);
}

export function formatPrice(cents: number) {
  if (cents === 0) return "Free";
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

export function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "America/Indiana/Indianapolis",
  });
}
