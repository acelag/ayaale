import type { Item } from "./model";

// What is written when an offer is added to a trip, now and in earlier versions of the site.
const written =
  /^Ayaale (sample )?offer: (\d+)% off, (LKR [\d,.]+ per \w+)(?:, ([^.]+))?\. (?:((?:Stay by|Valid until) [^.]+)|Expired)\.(?: Not booked\.)? Confirm (?:availability and charges )?with the venue\.\s*/;

/** An offer's terms as short labels, and whatever the traveller wrote after them. */
export function offerNote(item: Pick<Item, "notes" | "offerId"> & { cost?: number }) {
  const found = item.offerId ? item.notes.match(written) : null;
  if (!found) return { labels: [], rest: item.notes };
  const [all, sample, off, price, basis, until] = found;
  return {
    labels: [
      sample ? "Sample offer" : "",
      off + "% off",
      // For one person, or one night, this is the total shown beside it.
      Number(price.replace(/[^\d.]/g, "")) === item.cost ? "" : price,
      // Rooms and nights explain the total. The number of people is the trip's own.
      basis?.includes("×") ? basis : "",
      until ?? "",
    ].filter(Boolean),
    rest: item.notes.slice(all.length),
  };
}
/** Where a plan is, without saying its name twice. */
export const placeOf = ({ title, from }: Pick<Item, "title" | "from">) =>
  from.startsWith(title + ", ") ? from.slice(title.length + 2) : from === title ? "" : from;
