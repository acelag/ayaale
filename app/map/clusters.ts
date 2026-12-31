import type { Place } from "./place";

export type Pin = Pick<Place, "name" | "id" | "lat" | "lng"> &
  Partial<Pick<Place, "photo" | "revision">> & { label?: string };
export type Cluster = {
  p: Pin;
  members: Pin[];
  point: { x: number; y: number };
  /** Every member is at one point, so zooming in would not separate them. */
  stacked: boolean;
};

/**
 * Joins pins that would cover each other. The first pin leads its cluster, so prices
 * should come cheapest first. The picked pin only joins offers at its own point.
 */
export function clusterPins(
  items: Pin[],
  place: (p: Pin) => { x: number; y: number },
  zoom: number,
  picked?: Pin,
) {
  const clusters: Cluster[] = [];
  const ordered = picked?.label ? [picked, ...items.filter((p) => p !== picked)] : items;
  for (const p of ordered) {
    const point = place(p);
    const [width, height] = p.label ? [64, 36] : [42, 46];
    const same = (g: Cluster) => !!p.label && g.p.lat === p.lat && g.p.lng === p.lng;
    const near = clusters.find(
      (g) =>
        !!g.p.label === !!p.label &&
        (same(g) ||
          (zoom < 18 &&
            p !== picked &&
            g.p !== picked &&
            Math.abs(g.point.x - point.x) < width &&
            Math.abs(g.point.y - point.y) < height)),
    );
    if (near) {
      near.stacked &&= same(near);
      near.members.push(p);
    } else clusters.push({ p, members: [p], point, stacked: true });
  }
  return clusters;
}
