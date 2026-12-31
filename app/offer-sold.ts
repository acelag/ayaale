/**
 * Offers sold as a whole, not per room or per person. Nights are only for packages with a stay.
 * Everything else is priced per room and night, or per person.
 */
export type Sold =
  { by: "villa"; guests: number } | { by: "package"; guests: number; nights?: number };
type Offer = { kind?: string; sold?: Sold };
export const mostGuests = 500;
export const mostNights = 14;
const stays = (h: Offer) => !h.kind || h.kind === "Stays";
const count = (n: number, one: string) => n + " " + one + (n === 1 ? "" : "s");

/** What one price buys. */
export const unitOf = (h: Offer) =>
  h.sold?.by === "package" ? "package" : stays(h) ? "night" : "person";
/** The nights a package covers, or 0 when guests choose how long to stay. */
export const packageNights = (h: Offer) =>
  h.sold?.by === "package" && stays(h) ? (h.sold.nights ?? 1) : 0;
/** Such as "Whole villa · Up to 10 guests" or "2 days, 1 night · For 10 guests". */
export function soldLabel(h: Offer) {
  if (!h.sold) return "";
  // The number isn't there yet while the offer is being written.
  if (!h.sold.guests) return h.sold.by === "villa" ? "Whole villa" : "Package";
  if (h.sold.by === "villa") return "Whole villa · Up to " + count(h.sold.guests, "guest");
  const nights = packageNights(h);
  return (
    (nights ? count(nights + 1, "day") + ", " + count(nights, "night") + " · " : "") +
    "For " +
    count(h.sold.guests, "guest")
  );
}
/** What is on offer, for lists that show several from one place. */
export const offerLine = (h: Offer & { room: string }) =>
  [h.room, soldLabel(h)].filter(Boolean).join(" · ");
/** The price's choice, tidied, or null if it can't be right. */
export function cleanSold(kind: string | undefined, value: unknown): Sold | undefined | null {
  if (value === undefined || value === null) return undefined;
  const { by, guests, nights } = value as { by?: unknown; guests?: unknown; nights?: unknown };
  const whole = (n: unknown, most: number): n is number =>
    typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= most;
  if (!whole(guests, mostGuests)) return null;
  if (by === "villa") return stays({ kind }) ? { by, guests } : null;
  if (by !== "package") return null;
  if (!stays({ kind })) return { by, guests };
  return whole(nights, mostNights) ? { by, guests, nights } : null;
}
/** Whether a group of this size can take the offer. Rooms can be booked together. */
export function suits(h: Offer & { terms?: { min?: number; max?: number } }, guests: number) {
  if (!guests) return true;
  if (h.terms?.min && guests < h.terms.min) return false;
  if (h.terms?.max && guests > h.terms.max) return false;
  return !h.sold || guests <= h.sold.guests;
}
