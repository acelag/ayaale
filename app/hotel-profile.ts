import { venuePoint } from "./venue-point";
import { blankContact, cleanContact, type Contact } from "./contact";
import { districts } from "./offer-locations";
export const facilities = [
  "Free Wi-Fi",
  "Swimming pool",
  "Parking",
  "Restaurant",
  "Air conditioning",
  "Beach access",
  "Spa",
  "Gym",
  "Family rooms",
  "Wheelchair access",
  "Airport transfers",
  "Pet friendly",
];
export type Profile = {
  logo?: string;
  name: string;
  city: string;
  district: string;
  address: string;
  coordinates: string;
  facilities: string[];
  /** What new offers start with. Each offer keeps its own copy. */
  contact?: Contact;
};
export function cleanProfile(data: Partial<Profile> | null): Profile | null {
  if (
    !data ||
    typeof data.name !== "string" ||
    !data.name.trim() ||
    data.name.length > 100 ||
    typeof data.city !== "string" ||
    !data.city.trim() ||
    data.city.length > 100 ||
    !data.district ||
    !districts.includes(data.district) ||
    typeof data.address !== "string" ||
    data.address.length > 250 ||
    typeof data.coordinates !== "string" ||
    data.coordinates.length > 64 ||
    (data.coordinates.trim() && !venuePoint(data.coordinates)) ||
    !Array.isArray(data.facilities) ||
    !data.facilities.every((f) => facilities.includes(f))
  )
    return null;
  const contact =
    data.contact && !blankContact(data.contact) ? cleanContact(data.contact) : undefined;
  if (contact === null) return null;
  return {
    ...(typeof data.logo === "string" &&
    data.logo.length <= 11000 &&
    /^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(data.logo)
      ? { logo: data.logo }
      : {}),
    name: data.name.trim(),
    city: data.city.trim(),
    district: data.district,
    address: data.address.trim(),
    coordinates: data.coordinates.trim(),
    facilities: Array.from(new Set(data.facilities)),
    ...(contact && { contact }),
  };
}
export function matchesVenue(p: Profile, h: { name: string; city: string; district?: string }) {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  return same(p.name, h.name) && same(p.city, h.city) && (!h.district || p.district === h.district);
}
