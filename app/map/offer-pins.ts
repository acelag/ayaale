import { price, money, type Hotel } from "../card";
import { districtFor } from "../offer-locations";
import { townPoints } from "./town-points";

export function offerPins(offers: Hotel[]) {
  const groups = new Map<string, Hotel[]>();
  for (const offer of offers) {
    const district = offer.district || districtFor(offer.city);
    const key = district + "/" + offer.city;
    const location = townPoints[key] ? key : district + "/" + district;
    if (!townPoints[location]) continue;
    if (!groups.has(location)) groups.set(location, []);
    groups.get(location)!.push(offer);
  }
  return Array.from(groups, ([key, deals]) => {
    const [lat, lng] = townPoints[key];
    deals.sort((a, b) => price(a) - price(b));
    const town = key.split("/")[1];
    const area = deals.some((d) => d.city !== town) ? town + " District" : town;
    const label = "Rs. " + money(price(deals[0]));
    return {
      id: "offers:" + key,
      lat,
      lng,
      area,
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
