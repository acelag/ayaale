import { price, type Hotel } from "../card";
import { onDates } from "../offer-dates";
import type { LongWeekend } from "./long-weekends";

/**
 * Stays valid for every remaining night, then day outs valid on at least one remaining day.
 * Cheapest first within each. Days a hotel leaves out count as not valid.
 */
export function weekendOffers(offers: Hotel[], w: LongWeekend, today: string) {
  const first = w.start > today ? w.start : today;
  if (first > w.end) return [];
  const byPrice = (a: Hotel, b: Hotel) => price(a) - price(b);
  const covers = (h: Hotel) => onDates(h, { from: first, to: w.end });
  // On the last day there are no nights left.
  const stays =
    first < w.end ? offers.filter((h) => (h.kind ?? "Stays") === "Stays" && covers(h)) : [];
  const outings = offers.filter((h) => h.kind === "Day Outs" && covers(h));
  return [...stays.sort(byPrice), ...outings.sort(byPrice)];
}
/** Stays and day outs on now, latest to end first, for when nothing covers the chosen dates. */
export const currentOffers = (live: Hotel[], now: number) =>
  live
    .filter((h) => h.kind !== "Dining" && !(h.starts && h.starts > now))
    .sort((a, b) => b.expires - a.expires || price(a) - price(b));
/** The first six offers, keeping room for two day outs so a long list of stays never hides them. */
export function shortList(found: Hotel[]) {
  const outings = found.filter((h) => h.kind === "Day Outs");
  const stays = found.filter((h) => h.kind !== "Day Outs");
  return [...stays.slice(0, 6 - Math.min(2, outings.length)), ...outings].slice(0, 6);
}
