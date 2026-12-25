import type { Point, Stop } from "./route-points";

export function roadSections(stops: Pick<Stop, "point" | "flight">[]) {
  const sections: Point[][] = [];
  let section: Point[] = [];
  for (const stop of stops) {
    if (!stop.point || stop.flight) section = [];
    if (!stop.point) continue;
    const last = section.at(-1);
    if (last && last[0] === stop.point[0] && last[1] === stop.point[1]) continue;
    if (section.length === 24) section = [section[23]];
    section.push(stop.point);
    if (section.length === 2) sections.push(section);
  }
  return sections;
}
export type Road = { points: Point[]; km: number; minutes: number };
const cache = new Map<string, Road>();
let next = 0;
export async function drivingRoute(points: Point[], signal: AbortSignal): Promise<Road> {
  const key = points.map(([lat, lng]) => lng.toFixed(5) + "," + lat.toFixed(5)).join(";");
  const cached = cache.get(key);
  if (cached) return cached;
  while (next > Date.now()) {
    await new Promise((resolve) => setTimeout(resolve, next - Date.now()));
    signal.throwIfAborted();
  }
  next = Date.now() + 1100;
  const res = await fetch(
    "https://router.project-osrm.org/route/v1/driving/" + key + "?overview=full&geometries=geojson",
    {
      signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
      credentials: "omit",
      cache: "no-store",
    },
  );
  if (!res.ok) throw Error();
  const data = await res.json();
  const r = data.routes?.[0];
  if (
    data.code !== "Ok" ||
    !Number.isFinite(r?.distance) ||
    !Number.isFinite(r?.duration) ||
    !Array.isArray(r.geometry?.coordinates) ||
    r.geometry.coordinates.length < 2
  )
    throw Error();
  const road: Road = {
    km: r.distance / 1000,
    minutes: r.duration / 60,
    points: r.geometry.coordinates.map(([x, y]: number[]) => {
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 180 || Math.abs(y) > 90)
        throw Error();
      return [y, x];
    }),
  };
  if (cache.size >= 24) cache.delete(cache.keys().next().value!);
  cache.set(key, road);
  return road;
}
