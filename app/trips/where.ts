import { dayCity } from "./discovery";
import type { Item, Trip } from "./model";
import { locate, type Point } from "./route-points";
import { cities, city, km } from "./sri-lanka";

export type Near = { pin: Point; name: string };
const start = (i: Item) => i.fromPin ?? (i.from ? locate(i.from) : undefined);
const finish = (i: Item) => i.toPin ?? (i.to ? locate(i.to) : undefined) ?? start(i);
/** A town's name when there is one close by, or else what the plan calls the place. */
function named(pin: Point, text: string): Near {
  const [town] = cities
    .map((c) => ({ c, far: km(pin, c.pin) }))
    .filter(({ far }) => far <= 10)
    .sort((a, b) => a.far - b.far);
  return { pin, name: town?.c.name ?? (text.split(",").at(-1)?.trim() || "your plans") };
}
/** Where the traveller is that day, as far as their plans tell. */
export function whereabouts(trip: Trip, day: number): Near | undefined {
  const area = dayCity(trip, day);
  if (area) return { pin: city(area).pin, name: city(area).name };
  const byTime = [...trip.items].sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const at = (i: Item | undefined, end = false) => {
    const pin = i && (end ? finish(i) : start(i));
    return pin && named(pin, (end && i.to) || i.from);
  };
  const today = byTime.filter((i) => i.type !== "Flight" && i.day === day && start(i));
  // A journey says more about where the day ends than where it began.
  const moved = today.findLast((i) => i.type === "Transport" && i.to);
  const stay = byTime.findLast((i) => i.type === "Stay" && i.day <= day && i.until >= day);
  return (
    at(moved, true) ??
    at(today[0]) ??
    at(stay) ??
    at(
      byTime.findLast((i) => i.day < day && finish(i)),
      true,
    ) ??
    at(byTime.find((i) => i.day > day && start(i)))
  );
}
