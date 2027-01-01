import type { Place } from "./place";
import { spots, resolve, isCity } from "../trips/sri-lanka";
import type { Visit } from "./visit";
import { placePhoto, starterPhotos } from "./photos";
export type Destination = (typeof spots)[number] & {
  visit?: Visit;
  unknownFee?: boolean;
  photo?: string;
};
export type Catalogue = Destination[];
export function buildCatalogue(rows: Place[]): Catalogue {
  const result = new Map<string, Destination>(
    spots.map((s) => [s.id, { ...s, photo: starterPhotos.get(s.id) }]),
  );
  for (const p of rows) {
    const original = result.get(p.id);
    result.delete(p.id);
    if (!p.published) continue;
    const area = p.area ?? original?.area ?? resolve(p.town)?.id ?? resolve(p.district)?.id;
    if (!area || !isCity(area)) continue;
    const v = p.visit;
    result.set(p.id, {
      id: p.id,
      area,
      title: p.name,
      pin: [p.lat, p.lng],
      tags: original?.tags ?? p.category,
      fee: v?.entryNotApplicable ? 0 : (v?.local ?? (v ? 0 : (original?.fee ?? 0))),
      unknownFee: !v?.entryNotApplicable && v?.local === undefined && (!!v || !original),
      visit: v,
      photo: placePhoto(p),
    });
  }
  return [...result.values()];
}
