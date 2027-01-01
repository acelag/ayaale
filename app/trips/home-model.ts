import type { Hotel } from "../card";
import { matches, type Match } from "./matches";
import { distance, shift, type Item, type Trip } from "./model";
import { samples } from "./samples";
import { cities, city } from "./sri-lanka";
import { openStays } from "./stay-offers";

const lastDay = (t: Trip) => shift(t.start, t.days - 1);
const count = (n: number, one: string, many = one + "s") => n + " " + (n === 1 ? one : many);

/** The trip under way, or else the one that starts soonest. */
export function nextTrip(trips: Trip[], today: string) {
  return trips
    .filter((t) => lastDay(t) >= today)
    .sort((a, b) => a.start.localeCompare(b.start))[0] as Trip | undefined;
}
/** Trips still to come by date, then past ones, the latest first. */
export function inOrder(trips: Trip[], today: string) {
  const past = (t: Trip) => lastDay(t) < today;
  return [...trips].sort(
    (a, b) =>
      Number(past(a)) - Number(past(b)) ||
      (past(a) ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start)),
  );
}
/** Such as "Starts in 3 days" or "Day 2 of 4". */
export function countdown(t: Trip, today: string) {
  const wait = distance(today, t.start);
  if (wait > 1) return "Starts in " + wait + " days";
  if (wait === 1) return "Starts tomorrow";
  if (t.days === 1) return "Today";
  return wait === 0 ? "Starts today" : "Day " + (1 - wait) + " of " + t.days;
}
/** What is still to be arranged, the most useful first. */
export function toDo(t: Trip, today: string) {
  const list: string[] = [];
  const nights = openStays(t, today).reduce((n, s) => n + s.until - s.day, 0);
  if (nights)
    list.push(
      nights === t.days - 1
        ? "No hotel chosen yet"
        : "No hotel for " + count(nights, "night") + " yet",
    );
  const free = Array.from({ length: t.days }, (_, day) => day).filter(
    (day) =>
      shift(t.start, day) >= today &&
      !t.items.some((i) => i.type !== "Stay" && i.day <= day && i.until >= day),
  );
  if (free.length === t.days) list.push("Nothing planned yet");
  else if (free.length === 1) list.push("Nothing planned on day " + (free[0] + 1));
  else if (free.length) list.push("Nothing planned on " + count(free.length, "day"));
  // Adding an offer books nothing. The traveller still has to call the venue.
  const ask = t.items.filter(
    (i) => i.offerId && !i.booked && !i.confirmed && !i.done && shift(t.start, i.until) >= today,
  );
  if (ask.length === 1) list.push("Confirm " + ask[0].title);
  else if (ask.length) list.push("Confirm " + count(ask.length, "offer") + " with the venues");
  const over = t.items.reduce((sum, i) => sum + i.cost, 0) - t.budget;
  if (t.budget > 0 && over > 0)
    list.push("LKR " + Math.round(over).toLocaleString("en-US") + " over budget");
  return list;
}

const pictures: Record<string, string> = {
  anuradhapura: "/map/anuradhapura-ruwanwelisaya.webp",
  colombo: "/map/colombo-galle-face-green.webp",
  dambulla: "/map/dambulla-dambulla-cave-temple.webp",
  ella: "/map/ella-nine-arch-bridge.webp",
  galle: "/map/galle-galle-fort-lighthouse.webp",
  kandy: "/map/kandy-temple-of-the-sacred-tooth-relic.webp",
  "nuwara-eliya": "/map/nuwara-eliya-gregory-lake.webp",
  sigiriya: "/sigiriya.webp",
};
/** A small square photo of somewhere on the trip, or of something planned, if there is one. */
export function pictureOf(
  t: Trip,
  photoOf: (i: Item) => string | undefined = () => undefined,
): string | undefined {
  const sample = t.sample && samples.find((s) => s.name === t.name);
  if (sample) return "/map/" + sample.image + ".webp";
  const places = t.guide
    ? t.guide.stops
    : t.items.map(
        (i) =>
          i.area ??
          cities.find((c) => pictures[c.id] && (i.to || i.from).includes(c.name))?.id ??
          "",
      );
  return places.map((id) => pictures[id]).find(Boolean) ?? t.items.map(photoOf).find(Boolean);
}
/** The towns and places a trip goes to, in order. */
export function placesOf(trip: Trip) {
  const plans = [...trip.items].sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const places = new Set<string>(trip.guide?.stops.map((id) => city(id).name));
  for (const plan of trip.guide ? [] : plans) {
    const place =
      plan.type === "Stay"
        ? plan.from.split(",").at(-1)?.trim()
        : plan.type === "Transport"
          ? plan.to.trim()
          : "";
    if (place && plan.type === "Stay" && [...places].some((name) => place.endsWith(" " + name)))
      continue;
    if (place && !/airport|pier|\([a-z]{3}\)$/i.test(place)) places.add(place);
  }
  if (!places.size)
    for (const plan of plans) {
      const place = (plan.to || plan.from).replace(/\s*\([a-z]{3}\)$/i, "").trim();
      if (place) places.add(place);
    }
  return [...places];
}
export type Fit = { trip: Trip; day: number; match: Match };
/** Saved offers that suit a coming trip: near a town, on a day it is there, with time for it. */
export function savedFits(trips: Trip[], saved: Hotel[], now: number, today: string): Fit[] {
  const coming = inOrder(trips, today).filter((t) => lastDay(t) >= today);
  return saved.flatMap((offer) => {
    for (const trip of coming) {
      if (trip.items.some((i) => i.offerId === offer.id)) continue;
      const stays = openStays(trip, today);
      for (let day = Math.max(0, distance(trip.start, today)); day < trip.days; day++) {
        const stay = stays.find((s) => s.day === day);
        const [match] = matches(trip, day, [offer], now, stay);
        if (match) return [{ trip, day, match }];
      }
    }
    return [];
  });
}

/** Trips made before signing in that this account doesn't have yet. */
export function toImport(local: Trip[], mine: Trip[], imported: string[]) {
  const print = (t: Trip) => JSON.stringify([t.name, t.start, t.days, t.items]);
  const have = new Set(mine.map(print));
  return local.filter((t) => !imported.includes(t.id) && !have.has(print(t)));
}
