import type { Hotel } from "./card";
import type { Filters } from "./filters";
import { stayPlan, stayPlans } from "./meal-badge";
import { datesLabel, onDates, type Dates } from "./offer-dates";
import { suits } from "./offer-sold";

export type Wanted = Pick<Filters, "type" | "meal" | "area"> & {
  district: string[];
  dates: Dates | null;
  /** How many people are going, or 0 when nobody has said. */
  guests: number;
  /** Offers the search found, or null when nothing is searched for. */
  found: Set<string> | null;
};
export type Part = keyof Wanted;
const nothing: Wanted = {
  type: "All",
  meal: "",
  area: "All offers",
  district: [],
  dates: null,
  guests: 0,
  found: null,
};

/** The offers that pass every filter, apart from any left out. */
export function matching(offers: Hotel[], wanted: Wanted, ...without: Part[]) {
  const w = { ...wanted };
  for (const part of without) Object.assign(w, { [part]: nothing[part] });
  return offers.filter(
    (h) =>
      (w.type === "All" || w.type === (h.kind ?? "Stays")) &&
      (!w.meal || stayPlan(h)?.value === w.meal) &&
      (w.area === "All offers" || w.area === h.category) &&
      (!w.district.length || w.district.includes(h.district ?? "")) &&
      (!w.found || w.found.has(h.id)) &&
      (!w.dates || onDates(h, w.dates)) &&
      suits(h, w.guests),
  );
}

const kinds: Record<string, string> = {
  Stays: "stays",
  Dining: "dining offers",
  "Day Outs": "day outs",
};
const areas: Record<string, string> = {
  Beach: "by the beach",
  "Hill country": "in the hill country",
  City: "in the city",
};
/** Says which filters left the list empty, such as "No day outs in the city match “spa”." */
export function noMatches(wanted: Wanted, query: string, saved = false) {
  const plan = stayPlans.find((p) => p.value === wanted.meal)?.label.toLowerCase();
  const [first, ...more] = wanted.district;
  return (
    [
      saved ? "No saved" : "No",
      kinds[wanted.type] ?? "offers",
      plan && "with " + plan,
      areas[wanted.area],
      first && "in " + (more.length ? `the ${more.length + 1} districts you chose` : first),
      wanted.guests > 0 && "for " + wanted.guests + (wanted.guests === 1 ? " guest" : " guests"),
      wanted.dates && (wanted.guests ? "on " : "for ") + datesLabel(wanted.dates),
      wanted.found && `match “${query.trim()}”`,
    ]
      .filter(Boolean)
      .join(" ") + "."
  );
}
const widen: [Part, string][] = [
  ["dates", "Any dates"],
  ["guests", "Any number of guests"],
  ["meal", "Any meal plan"],
  ["area", "All areas"],
  ["district", "All districts"],
  ["type", "All offer types"],
  ["found", "Clear search"],
];
/** The one filter to drop that brings offers back, if dropping just one is enough. */
export function rescue(offers: Hotel[], wanted: Wanted) {
  for (const [part, label] of widen) {
    const count = matching(offers, wanted, part).length;
    if (count) return { part, label, count };
  }
}
