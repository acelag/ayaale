import { price, money, type Hotel } from "../card";
import { districtFor } from "../offer-locations";
import { venuePoint } from "../venue-point";
import { townPoints } from "./town-points";

type Group = { point: [number, number]; town?: string; deals: Hotel[] };
function areaName({ town, deals }: Group) {
  if (town) return deals.some((d) => d.city !== town) ? town + " District" : town;
  // Offers sharing an exact pin usually belong to one venue.
  const [first, ...rest] = deals;
  const same = (key: "name" | "city") =>
    rest.every((d) => d[key].trim().toLowerCase() === first[key].trim().toLowerCase());
  return same("name") ? first.name.trim() : same("city") ? first.city.trim() : "Shared location";
}
export function offerPins(offers: Hotel[]) {
  const groups = new Map<string, Group>();
  for (const offer of offers) {
    const venue = venuePoint(offer.coordinates);
    let key: string, group: Omit<Group, "deals">;
    if (venue) {
      key = "venue:" + venue.join(",");
      group = { point: venue };
    } else {
      const district = offer.district || districtFor(offer.city);
      key = district + "/" + offer.city;
      if (!townPoints[key]) key = district + "/" + district;
      if (!townPoints[key]) continue;
      group = { point: townPoints[key], town: key.split("/")[1] };
    }
    if (!groups.has(key)) groups.set(key, { ...group, deals: [] });
    groups.get(key)!.deals.push(offer);
  }
  return Array.from(groups, ([key, group]) => {
    const { deals, town } = group;
    const [lat, lng] = group.point;
    deals.sort((a, b) => price(a) - price(b));
    const area = areaName(group);
    const label = "Rs. " + money(price(deals[0]));
    return {
      id: "offers:" + key,
      lat,
      lng,
      area,
      exact: !town,
      deals,
      label,
      name:
        area +
        " · " +
        deals.length +
        (deals.length === 1 ? " offer" : " offers") +
        " from " +
        label,
    };
  });
}

// Search and old shared links still address a venue. Map selections address one offer.
export function individualPins(groups: ReturnType<typeof offerPins>) {
  return groups.flatMap((group) =>
    group.deals.map((deal) => {
      const label = "Rs. " + money(price(deal));
      return {
        ...group,
        groupId: group.id,
        id: "offer:" + deal.id,
        label,
        name: [deal.name, deal.kind ?? "Stays", deal.room, label].filter(Boolean).join(" · "),
        deals: [deal],
      };
    }),
  );
}
