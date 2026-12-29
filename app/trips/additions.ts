import { quote, restriction, service } from "../offer-terms";
import { visitFits } from "../map/visit";
import { price, unit, validity, type Hotel } from "../card";
import type { Place } from "../map/place";
import { districtFor } from "../offer-locations";
import { townPoints } from "../map/town-points";
import { venuePoint } from "../venue-point";
import { dayCity } from "./discovery";
import { empty, shift, type Item, type Trip } from "./model";
import { schedule } from "./schedule";
import { spots } from "./sri-lanka";

export type Addition = { place: Place; offer?: undefined } | { offer: Hotel; place?: undefined };
export const colomboDate = (at = Date.now()) =>
  new Date(at).toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" });
export function kindOf({ place, offer }: Addition): "Stay" | "Food" | "Activity" {
  if (place) return place.category === "Food" ? "Food" : "Activity";
  return offer.kind === "Dining" ? "Food" : offer.kind === "Day Outs" ? "Activity" : "Stay";
}
const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
const length = (a: Addition) =>
  (a.offer && a.offer.kind !== "Stays" && a.offer.kind ? service(a.offer).duration : undefined) ??
  a.place?.visit?.duration ??
  (a.offer?.kind === "Day Outs" ? 180 : kindOf(a) === "Food" ? 90 : a.place?.visit ? 90 : 120);
export const fitsDay = (trip: Trip, a: Addition, day: number, time?: string) =>
  visitFits(a.place?.visit, shift(trip.start, day), time ? minutes(time) : undefined, length(a));

/** The planner fills nights with "Hotel near Kandy centre" until a real hotel is chosen. */
export const suggested = (i: Item) =>
  i.type === "Stay" &&
  !i.booked &&
  !i.confirmed &&
  !i.locked &&
  !i.done &&
  i.spent === undefined &&
  / near .+ centre$/.test(i.title) &&
  i.notes === "Suggested area only. Confirm availability and amenities.";
const overlaps = (i: Item, day: number, until: number) =>
  i.type === "Stay" && i.until > i.day && i.day < until && i.until > day;

/** Nights available from this day, up to the end of the trip or the next chosen hotel. */
export function nightsFrom(trip: Trip, day: number) {
  let nights = 0;
  while (
    day + nights < trip.days - 1 &&
    !trip.items.some((i) => !suggested(i) && overlaps(i, day + nights, day + nights + 1))
  )
    nights++;
  return nights;
}
/** Days from today onwards that can take this addition. */
export function openDays(trip: Trip, a: Addition, today: string) {
  return Array.from({ length: trip.days }, (_, day) => day).filter(
    (day) =>
      shift(trip.start, day) >= today &&
      fitsDay(trip, a, day) &&
      (kindOf(a) !== "Stay" || nightsFrom(trip, day) > 0),
  );
}
export function buildItem(
  trip: Trip,
  a: Addition,
  { day, nights, time }: { day: number; nights: number; time: string },
): Item {
  const type = kindOf(a);
  const stay = type === "Stay";
  const end = minutes(time) + length(a);
  const base: Item = {
    ...empty,
    id: crypto.randomUUID(),
    type,
    day,
    until: stay ? day + nights : day,
    time: stay ? "14:00" : time,
    end: stay ? "11:00" : end < 1440 ? clock(end) : "",
  };
  const { place, offer } = a;
  if (place) {
    const spot = spots.find((s) => s.id === place.id);
    return {
      ...base,
      title: place.name,
      from: place.name + ", " + place.town,
      fromPin: [place.lat, place.lng],
      area: place.area ?? spot?.area ?? dayCity(trip, day),
      closes: place.visit?.closes,
      spot: place.id,
      cost: place.visit?.entryNotApplicable
        ? 0
        : (place.visit?.local ?? (place.visit ? 0 : (spot?.fee ?? 0))) * trip.people,
      notes: place.visit?.entryNotApplicable
        ? "Added from the Ayaale map. Entry fee not applicable."
        : place.visit?.local !== undefined
          ? "Added from the Ayaale map. Based on the local adult rate."
          : "Added from the Ayaale map. Check opening times and entry fees.",
    };
  }
  const city = offer.city.trim();
  const venue = venuePoint(offer.coordinates);
  const bill = quote(offer, trip.people, nights);
  const district = offer.district || districtFor(city);
  return {
    ...base,
    offerId: offer.id,
    title: offer.name.trim(),
    from: venue ? offer.name.trim() + ", " + city : city,
    fromPin: venue ?? townPoints[district + "/" + city],
    area: dayCity(trip, day),
    cost: bill.total,
    notes:
      `Ayaale ${offer.sample ? "sample offer" : "offer"}: ${offer.discount}% off, ` +
      `LKR ${price(offer).toLocaleString("en-US")} per ${unit(offer)}${stay ? " × " + bill.rooms + " room(s)" : " × " + trip.people}. ` +
      `${validity(offer.expires, 0, offer.kind)}. Confirm availability and charges with the venue.`,
  };
}
/** Timing problems this item adds to its day. */
export function clashes(trip: Trip, item: Item) {
  if (item.type === "Stay") return [];
  const plans = trip.items.filter((i) => i.day === item.day);
  const before = new Set(schedule(plans, trip.guide?.mode).warnings);
  return schedule([...plans, item], trip.guide?.mode).warnings.filter((w) => !before.has(w));
}
/** The first start time that fits the day, or the usual time when none does. */
export function suggestTime(trip: Trip, a: Addition, day: number) {
  const usual =
    a.offer && kindOf(a) !== "Stay"
      ? clock(service(a.offer).start)
      : kindOf(a) === "Food"
        ? "12:30"
        : "09:00";
  // Meals can be in the evening. Visits should start by 4 pm.
  const latest = kindOf(a) === "Food" ? 1200 : 960;
  const v = a.place?.visit;
  const first = v?.opens ?? "00:00";
  const choices = Array.from({ length: 48 }, (_, i) => clock(30 * i)).filter(
    (t) => minutes(t) >= minutes(usual) && minutes(t) <= latest,
  );
  if (v && (v.opens || v.closes || v.last))
    choices.push(first, ...Array.from({ length: 48 }, (_, i) => clock(i * 30)));
  const possible = choices.filter((t) => fitsDay(trip, a, day, t));
  for (const time of possible) {
    if (!clashes(trip, buildItem(trip, a, { day, nights: 0, time })).length) return time;
  }
  return possible[0] ?? usual;
}
/** The first open day with room for a visit, or the first open day when all are busy. */
export function bestDay(trip: Trip, a: Addition, days: number[]): number | undefined {
  if (kindOf(a) === "Stay") return days[0];
  return (
    days.find((day) => {
      const time = suggestTime(trip, a, day);
      return !clashes(trip, buildItem(trip, a, { day, nights: 0, time })).length;
    }) ?? days[0]
  );
}
export function replacesSuggestion(trip: Trip, item: Item) {
  return (
    item.type === "Stay" &&
    trip.items.some((i) => suggested(i) && overlaps(i, item.day, item.until))
  );
}
/** Adds the item. Suggested hotels give way for those nights, chosen hotels never do. */
export function addItem(trip: Trip, item: Item): Trip {
  if (item.until >= trip.days) throw Error("This trip is now shorter. Choose another day.");
  if (item.type !== "Stay") return { ...trip, items: [...trip.items, item] };
  if (item.until <= item.day || nightsFrom(trip, item.day) < item.until - item.day)
    throw Error("These nights already have a hotel. Choose other nights.");
  const items = trip.items.flatMap((i) => {
    if (!suggested(i) || !overlaps(i, item.day, item.until)) return i;
    const nightly = i.cost / (i.until - i.day);
    const part = (day: number, until: number, change: Partial<Item>) =>
      until > day
        ? [{ ...i, day, until, cost: Math.round(nightly * (until - day)), ...change }]
        : [];
    const earlier = part(i.day, item.day, { end: "10:00" });
    return [
      ...earlier,
      ...part(item.until, i.until, {
        time: "14:00",
        ...(earlier.length ? { id: crypto.randomUUID() } : {}),
      }),
    ];
  });
  return { ...trip, items: [...items, item] };
}
/** Dates on which the offer's price does not apply. */
export function outsideOffer(trip: Trip, item: Item, offer?: Hotel) {
  if (!offer || !trip.start) return "";
  const last = shift(trip.start, item.type === "Stay" ? item.until - 1 : item.day);
  if (last > colomboDate(offer.expires))
    return validity(offer.expires, 0, offer.kind) + ". The price may be different on your dates.";
  if (offer.starts && shift(trip.start, item.day) < colomboDate(offer.starts))
    return "This offer has not started on your dates. The price may be different.";
  return restriction(
    offer,
    trip.people,
    shift(trip.start, item.day),
    Math.max(1, item.until - item.day),
    item.time,
    item.end,
  );
}
