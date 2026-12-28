import type { Hotel } from "../card";
import { districts } from "../offer-locations";
import { plain } from "../plain";
import type { offerPins } from "./offer-pins";
import { placeNames, type Place } from "./place";
import { townPoints } from "./town-points";

export type Result = {
  id: string;
  kind: "District" | "Town" | "Place" | "Venue";
  name: string;
  detail: string;
  lat: number;
  lng: number;
  zoom: number;
  /** The pin to open. Towns and districts only move the map. */
  pin?: string;
};
/** Lower is better: whole name, start of name, start of a word, anywhere. Null is no match. */
function score(name: string, query: string) {
  const text = plain(name);
  if (text === query) return 0;
  if (text.startsWith(query)) return 1;
  if ((" " + text).includes(" " + query)) return 2;
  // Ignore spaces, so "nuwaraeliya" finds Nuwara Eliya.
  const compact = query.replaceAll(" ", "");
  return text.replaceAll(" ", "").includes(compact) ? 3 : null;
}
const towns: Result[] = Object.entries(townPoints).map(([key, [lat, lng]]) => {
  const [district, name] = key.split("/");
  const detail = "Town · " + district + " District";
  return { id: "town:" + key, kind: "Town", name, detail, lat, lng, zoom: 13 };
});
const areas: Result[] = districts.flatMap((name) => {
  const inside = Object.entries(townPoints).filter(([key]) => key.startsWith(name + "/"));
  if (!inside.length) return [];
  const middle = (axis: 0 | 1) =>
    inside.reduce((sum, [, point]) => sum + point[axis], 0) / inside.length;
  const [lat, lng] = townPoints[name + "/" + name] ?? [middle(0), middle(1)];
  return [
    { id: "district:" + name, kind: "District", name, detail: "District", lat, lng, zoom: 10 },
  ];
});
function venues(pins: ReturnType<typeof offerPins>): Result[] {
  return pins.flatMap((pin) => {
    const names = new Map<string, Hotel[]>();
    for (const h of pin.deals) {
      const name = h.name.trim();
      names.set(name, [...(names.get(name) ?? []), h]);
    }
    return Array.from(names, ([name, deals]) => ({
      id: "venue:" + pin.id + ":" + name,
      kind: "Venue" as const,
      name,
      detail: deals[0].city + " · " + deals.length + (deals.length === 1 ? " offer" : " offers"),
      lat: pin.lat,
      lng: pin.lng,
      zoom: pin.exact ? 15 : 13,
      pin: pin.id,
    }));
  });
}
const order = ["District", "Town", "Place", "Venue"];
export function searchMap(
  text: string,
  places: Place[],
  pins: ReturnType<typeof offerPins>,
  limit = 8,
): Result[] {
  const query = plain(text);
  if (query.length < 2) return [];
  const names = new Map(places.map((p) => ["place:" + p.id, placeNames(p)]));
  const spots: Result[] = places.map((p) => ({
    id: "place:" + p.id,
    kind: "Place",
    name: p.name,
    detail: p.category + " · " + p.town,
    lat: p.lat,
    lng: p.lng,
    zoom: 14,
    pin: p.id,
  }));
  return [...areas, ...towns, ...spots, ...venues(pins)]
    .flatMap((result) => {
      const rank = Math.min(
        ...(names.get(result.id) ?? [result.name]).map((n) => score(n, query) ?? Infinity),
      );
      return !Number.isFinite(rank) ? [] : [{ result, rank }];
    })
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        order.indexOf(a.result.kind) - order.indexOf(b.result.kind) ||
        a.result.name.localeCompare(b.result.name),
    )
    .slice(0, limit)
    .map(({ result }) => result);
}
