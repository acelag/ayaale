import { price, type Hotel } from "../card";
import { nearbyOffers, type Nearby } from "../map/nearby";
import { addItem, buildItem, colomboDate, nightsFrom, suggested } from "./additions";
import { dayCity } from "./discovery";
import { distance, shift, type Item, type Trip } from "./model";
import { locate } from "./route-points";
import { city } from "./sri-lanka";
import { venuePoint } from "../venue-point";

/** Nights that still need a real hotel. The item is the planner's suggestion, if there is one. */
export type OpenStay = { day: number; until: number; area: string; item?: Item };

export function openStays(trip: Trip, today: string): OpenStay[] {
  const first = Math.max(0, distance(trip.start, today));
  const stays: OpenStay[] = [];
  for (const item of trip.items) {
    if (!item.area || !suggested(item)) continue;
    const day = Math.max(item.day, first);
    const until = Math.min(item.until, day + nightsFrom(trip, day));
    if (until > day) stays.push({ day, until, area: item.area, item });
  }
  const filled = (night: number) =>
    trip.items.some((i) => i.type === "Stay" && i.day <= night && i.until > night);
  for (let day = first; day < trip.days - 1; day++) {
    const area = dayCity(trip, day);
    if (!area || filled(day)) continue;
    let until = day + 1;
    while (until < trip.days - 1 && !filled(until) && dayCity(trip, until) === area) until++;
    stays.push({ day, until, area });
    day = until - 1;
  }
  return stays.sort((a, b) => a.day - b.day);
}
/** Hotel offers near the stop that are valid on every night. Nearest first, then cheapest. */
export function stayOffers(trip: Trip, stay: OpenStay, offers: Hotel[]): Nearby[] {
  const [lat, lng] = city(stay.area).pin;
  const checkIn = shift(trip.start, stay.day);
  const lastNight = shift(trip.start, stay.until - 1);
  return nearbyOffers(
    { lat, lng },
    offers.filter(
      (h) =>
        (h.kind ?? "Stays") === "Stays" &&
        (!h.starts || colomboDate(h.starts) <= checkIn) &&
        colomboDate(h.expires) >= lastNight,
    ),
  );
}
export const stayCost = (stay: OpenStay, offer: Hotel) =>
  Math.round(price(offer) * (stay.until - stay.day) * 100) / 100;
/** Puts the offer in the trip for these nights, in place of any suggested hotel. */
export function chooseOffer(trip: Trip, stay: OpenStay, offer: Hotel) {
  const built = buildItem(
    trip,
    { offer },
    { day: stay.day, nights: stay.until - stay.day, time: "" },
  );
  // The suggestion already allows for arriving late and leaving early.
  const item: Item = {
    ...built,
    // Without an exact location, the planner's own pin for the town keeps the route as it was.
    fromPin: venuePoint(offer.coordinates) ?? locate(built.from) ?? built.fromPin,
    time: stay.item?.day === stay.day ? stay.item.time : built.time,
    end:
      stay.item?.until === stay.until
        ? stay.item.end
        : dayCity(trip, stay.until) === stay.area
          ? built.end
          : "06:30",
  };
  return { trip: addItem(trip, item), item };
}
