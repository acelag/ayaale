import type { Hotel } from "./card";
import { dates as listed, isStay, localDate } from "./offer-terms";
import { packageNights } from "./offer-sold";
import { shift } from "./trips/model";

/** The first and last day of a visit, in Sri Lanka. */
export type Dates = { from: string; to: string };
/** The most days a visitor can ask about at once. */
export const longest = 60;
export const weekend = "weekend";

const real = (iso: string) => {
  const time = Date.parse(iso);
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(iso);
};
/** Whether the address holds dates that can be read, whatever today is. */
export function datesOK(value: string) {
  if (value === weekend) return true;
  const [, from, to] = /^(\d{4}-\d\d-\d\d)_(\d{4}-\d\d-\d\d)$/.exec(value) ?? [];
  return !!from && real(from) && real(to) && from <= to && to <= shift(from, longest);
}
/** Saturday and Sunday, or what is left of them. */
export function thisWeekend(today: string): Dates {
  const day = new Date(today).getUTCDay();
  return day
    ? { from: shift(today, 6 - day), to: shift(today, 7 - day) }
    : { from: today, to: today };
}
/** The dates wanted, without any that have passed. Null means any dates. */
export function readDates(value: string, today: string): Dates | null {
  if (value === weekend) return thisWeekend(today);
  if (!value || !datesOK(value)) return null;
  const [from, to] = value.split("_");
  return to < today ? null : { from: from < today ? today : from, to };
}
/** Keeps the last day on or after the first, and not too far from it. */
export function datesValue(from: string, to: string) {
  if (!from) return "";
  return from + "_" + (to < from || to > shift(from, longest) ? from : to);
}

/** Whether an offer can be used on one day. For stays, that is the night of that day. */
function usable(h: Hotel, iso: string) {
  return (
    (!h.starts || localDate(h.starts) <= iso) &&
    localDate(h.expires) >= iso &&
    !h.terms?.weekdays?.includes(new Date(iso).getUTCDay()) &&
    !listed(h.terms?.excluded).includes(iso)
  );
}
/**
 * Stays need every night, leaving on the last day. A single day means that night.
 * Meals and day outs need just one of the days.
 */
export function onDates(h: Hotel, { from, to }: Dates) {
  const stay = isStay(h);
  const last = stay && to > from ? shift(to, -1) : to;
  const nights = packageNights(h);
  if (nights) {
    // A package has its own length, so it only needs to fit somewhere in the visit.
    for (let start = from; shift(start, nights - 1) <= last; start = shift(start, 1))
      if (Array.from({ length: nights }, (_, i) => shift(start, i)).every((d) => usable(h, d)))
        return true;
    return false;
  }
  for (let day = from; day <= last; day = shift(day, 1)) if (usable(h, day) !== stay) return !stay;
  return stay;
}

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const day = (iso: string) => Number(iso.slice(8));
const month = (iso: string) => months[Number(iso.slice(5, 7)) - 1];
/** Such as "2–3 Jan" or "30 Jan – 2 Feb". */
export function datesLabel({ from, to }: Dates) {
  if (from === to) return `${day(from)} ${month(from)}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${day(from)}–${day(to)} ${month(to)}`;
  return `${day(from)} ${month(from)} – ${day(to)} ${month(to)}`;
}
