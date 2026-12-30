import { matchesVenue } from "../../hotel-profile";
import { venuePoint } from "../../venue-point";
import { logoAddress } from "../hotel-logo/logos";
import { hotelProfiles } from "../hotel-profile/store";
import { originalHotel } from "../hotels/store";
import type { Hotel } from "../../card";

type Row = Hotel & { accountId?: string };
const owner = (h: Row) => h.accountId ?? originalHotel;
export async function withProfiles(offers: Row[]) {
  if (!offers.length) return offers;
  const profiles = await hotelProfiles([...new Set(offers.map(owner))]).catch(() => null);
  return offers.map((h) => {
    const profile = profiles?.get(owner(h));
    if (!profile || !matchesVenue(profile, h)) return h;
    return {
      ...h,
      ...(profile.logo && { logo: logoAddress(profile.logo) }),
      ...(!venuePoint(h.coordinates) &&
        venuePoint(profile.coordinates) && { coordinates: profile.coordinates }),
    };
  });
}
