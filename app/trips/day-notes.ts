import { holidays, shortName, sources, type Year } from "../calendar/holidays";
import { dayCity } from "./discovery";
import { shift, type Trip } from "./model";

const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" });
/** "2027-01-15" becomes "Fri". */
export const weekdayOf = (iso: string) => weekday.format(new Date(iso));

/** Holiday dates are only published a year or so ahead. */
export const holidaysKnown = (year: number): year is Year => year in sources;

export type Holiday = { name: string; poya: boolean; advice: string };
type Event = ReturnType<typeof holidays>[number];

/** What a holiday changes for someone travelling that day. */
function advise({ name, poya, date }: Event) {
  if (date === 413 || date === 414)
    return "Many shops and places to eat close for the New Year, and alcohol sales stop. Roads, buses and trains are busy around these days.";
  if (name.includes("Vesak"))
    return "Alcohol sales stop on Vesak and the day after. Expect lanterns, free food stalls and heavy evening traffic.";
  if (poya)
    return "Alcohol sales stop on Poya days, and some shops and places to eat may close. Temples, buses and trains can be busy.";
  if (date === 204 || date === 1225)
    return "Alcohol sales usually stop today, and some shops may close.";
  return "Banks and offices are closed, and some shops may be too. Popular places can be busier.";
}
export function holidaysOn(iso: string): Holiday[] {
  const year = Number(iso.slice(0, 4));
  if (!holidaysKnown(year)) return [];
  const date = Number(iso.slice(5, 7) + iso.slice(8, 10));
  const found = new Map<string, Holiday>();
  for (const e of holidays(year))
    if (e.date === date)
      found.set(e.name, { name: shortName(e.name), poya: e.poya, advice: advise(e) });
  return [...found.values()];
}

const local =
  /\b(CMB|RML|JAF|HRI|BTC|TRR)\b|colombo|katunayake|ratmalana|jaffna|palali|mattala|hambantota|batticaloa|trincomalee|sri lanka/i;
/** Whether the traveller is in Sri Lanka for any of the day. Flights say when they are not. */
export function inSriLanka(trip: Trip, day: number) {
  if (dayCity(trip, day)) return true;
  const flights = trip.items
    .filter((i) => i.type === "Flight")
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  // A place that was left empty says nothing, so it counts as being here.
  const here = (place: string) => !place.trim() || local.test(place);
  const last = flights.filter((f) => f.day < day).at(-1);
  const start = last ? last.to : (flights[0]?.from ?? "");
  return (
    here(start) ||
    flights.some((f) => f.day <= day && f.until >= day && (here(f.from) || here(f.to)))
  );
}
/** The Sri Lankan holidays this day of the trip falls on. */
export const tripHolidays = (trip: Trip, day: number) =>
  inSriLanka(trip, day) ? holidaysOn(shift(trip.start, day)) : [];
