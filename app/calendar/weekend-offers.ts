import { price, type Hotel } from "../card";
import { colomboDate } from "../trips/additions";
import { packageNights } from "../offer-sold";
import { distance, shift } from "../trips/model";
import type { LongWeekend } from "./long-weekends";

/**
 * Stays valid for every remaining night, then day outs valid on at least one remaining day.
 * Cheapest first within each. Dates use Sri Lanka time.
 */
export function weekendOffers(offers: Hotel[], w: LongWeekend, today: string) {
  const first = w.start > today ? w.start : today;
  if (first > w.end) return [];
  const covers = (h: Hotel, from: string, to: string) =>
    (!h.starts || colomboDate(h.starts) <= from) && colomboDate(h.expires) >= to;
  const byPrice = (a: Hotel, b: Hotel) => price(a) - price(b);
  const stays = offers.filter(
    (h) =>
      (h.kind ?? "Stays") === "Stays" &&
      first < w.end &&
      packageNights(h) <= distance(first, w.end) &&
      covers(h, first, shift(w.end, -1)),
  );
  // Starting by the last day and ending on or after the first leaves at least one day.
  const outings = offers.filter((h) => h.kind === "Day Outs" && covers(h, w.end, first));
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
