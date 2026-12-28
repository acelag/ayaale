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
export type Leg = { km: number; minutes: number };
export type LegTimes = ReadonlyMap<string, Leg>;
export const routeKey = (points: Point[]) =>
  points.map(([lat, lng]) => lng.toFixed(5) + "," + lat.toFixed(5)).join(";");
const listeners = new Set<() => void>();
const emptyLegs: LegTimes = new Map();
const tabKey = "ayaale.road-times.v1";
function restoredLegs(): LegTimes {
  if (typeof window === "undefined") return emptyLegs;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(tabKey) ?? "null");
    if (!Array.isArray(saved) || saved.length > 512) return emptyLegs;
    const valid = new Map<string, Leg>();
    for (const [key, leg] of saved) {
      if (
        typeof key === "string" &&
        Number.isFinite(leg?.km) &&
        leg.km > 0 &&
        Number.isInteger(leg.minutes) &&
        leg.minutes > 0
      )
        valid.set(key, { minutes: leg.minutes, km: leg.km });
    }
    return valid;
  } catch {
    return emptyLegs;
  }
}
let legs = restoredLegs();
export const roadTimes = {
  get: () => legs,
  server: () => emptyLegs,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
function rememberLegs(points: Point[], segments: { duration: number; distance: number }[]) {
  if (!Array.isArray(segments) || segments.length !== points.length - 1) return;
  const updated = new Map(legs);
  segments.forEach((segment, i) => {
    if (
      !segment ||
      !Number.isFinite(segment.duration) ||
      segment.duration <= 0 ||
      !Number.isFinite(segment.distance) ||
      segment.distance <= 0
    )
      return;
    const key = routeKey([points[i], points[i + 1]]);
    updated.delete(key);
    updated.set(key, { minutes: Math.ceil(segment.duration / 60), km: segment.distance / 1000 });
  });
  while (updated.size > 512) updated.delete(updated.keys().next().value!);
  legs = updated;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(tabKey, JSON.stringify([...updated]));
    } catch {
      /* Storage disabled. Keep the in-memory measurements. */
    }
  }
  listeners.forEach((fn) => fn());
}
const cache = new Map<string, Road>();
let next = 0;
export async function drivingRoute(points: Point[], signal: AbortSignal): Promise<Road> {
  const key = routeKey(points);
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
  signal.throwIfAborted();
  rememberLegs(points, points.length === 2 ? [r] : r.legs);
  if (cache.size >= 24) cache.delete(cache.keys().next().value!);
  cache.set(key, road);
  return road;
}
