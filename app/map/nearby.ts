import { price, type Hotel } from "../card";
import { districtFor } from "../offer-locations";
import { venuePoint } from "../venue-point";
import { townPoints } from "./town-points";

export const nearbyKm = 15;
export type Nearby = { offer: Hotel; km: number; exact: boolean };
const radians = (degrees: number) => (degrees * Math.PI) / 180;
/** Straight-line distance in kilometres. */
export function distance(a: [number, number], b: [number, number]) {
  const h =
    Math.sin(radians(b[0] - a[0]) / 2) ** 2 +
    Math.cos(radians(a[0])) * Math.cos(radians(b[0])) * Math.sin(radians(b[1] - a[1]) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Offers within reach of a place, nearest first and then cheapest. */
export function nearbyOffers(place: { lat: number; lng: number }, offers: Hotel[]): Nearby[] {
  return offers
    .flatMap((offer) => {
      const venue = venuePoint(offer.coordinates);
      const city = offer.city.trim();
      // A district centre can be far from the venue, so unknown towns are left out.
      const point = venue ?? townPoints[(offer.district || districtFor(city)) + "/" + city];
      if (!point) return [];
      const km = distance([place.lat, place.lng], point);
      return km <= nearbyKm ? [{ offer, km, exact: !!venue }] : [];
    })
    .sort((a, b) => a.km - b.km || price(a.offer) - price(b.offer));
}
export function distanceLabel({ km, exact }: Nearby) {
  if (exact) return (km < 1 ? "Under 1" : km.toFixed(1)) + " km away";
  return km < 1 ? "In the same area" : "About " + Math.round(km) + " km away";
}
