import { quote, restriction } from "../offer-terms";
import { type Hotel } from "../card";
import { packageNights } from "../offer-sold";
import { nearbyOffers, type Nearby } from "../map/nearby";
import { addItem, buildItem, nightsFrom, suggested } from "./additions";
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
/** Hotel offers near the stop, valid on every night they are for. Nearest first, then cheapest. */
export function stayOffers(
  trip: Trip,
  stay: OpenStay,
  offers: Hotel[],
  now = Date.now(),
): Nearby[] {
  const last = trip.items
    .filter((i) => i.day === stay.day && i.type !== "Stay" && i.fromPin)
    .sort((a, b) => b.time.localeCompare(a.time))[0];
  const [lat, lng] = last?.toPin ?? last?.fromPin ?? city(stay.area).pin;
  const checkIn = shift(trip.start, stay.day);

  return nearbyOffers(
    { lat, lng },
    offers.filter(
      (h) =>
        (h.kind ?? "Stays") === "Stays" &&
        h.expires > now &&
        nightsOf(stay, h) <= stay.until - stay.day &&
        !restriction(h, trip.people, checkIn, nightsOf(stay, h)),
    ),
  );
}
/** The nights an offer takes of a stay. A package has its own length, from the first night. */
export const nightsOf = (stay: OpenStay, offer: Hotel) =>
  packageNights(offer) || stay.until - stay.day;
export const stayCost = (stay: OpenStay, offer: Hotel, people = 2) =>
  quote(offer, people, nightsOf(stay, offer)).total;
/** Puts the offer in the trip for these nights, in place of any suggested hotel. */
export function chooseOffer(trip: Trip, stay: OpenStay, offer: Hotel, checkIn?: string) {
  const nights = nightsOf(stay, offer);
  const until = stay.day + nights;
  const built = buildItem(trip, { offer }, { day: stay.day, nights, time: "" });
  // The suggestion already allows for arriving late and leaving early.
  const item: Item = {
    ...built,
    // Without an exact location, the planner's own pin for the town keeps the route as it was.
    fromPin: venuePoint(offer.coordinates) ?? locate(built.from) ?? built.fromPin,
    time: checkIn ?? (stay.item?.day === stay.day ? stay.item.time : built.time),
    end:
      stay.item?.until === until
        ? stay.item.end
        : dayCity(trip, until) === stay.area
          ? built.end
          : "06:30",
  };
  return { trip: addItem(trip, item), item };
}
