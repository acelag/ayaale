import { plain } from "../plain";
import { placeNames, type Place } from "./place";

type Filters = { q?: string; district?: string; town?: string; category?: string };

/** Shared by the Places API and the Super Admin map and list. */
export function filterPlaces(rows: Place[], filters: Filters) {
  const terms = plain(filters.q ?? "")
    .split(" ")
    .filter(Boolean);
  const district = plain(filters.district ?? "");
  const town = plain(filters.town ?? "");
  const category = plain(filters.category ?? "");
  return rows.filter((p) => {
    if (district && plain(p.district) !== district) return false;
    if (town && plain(p.town) !== town) return false;
    if (category && plain(p.category) !== category) return false;
    if (!terms.length) return true;
    const text = plain([...placeNames(p), p.town, p.district, p.category].join(" "));
    return terms.every((term) => text.includes(term));
  });
}
