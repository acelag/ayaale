import { type Trip } from "./model";
import { spots } from "./sri-lanka";
import { spent, protectedItem } from "./discovery";
export async function rankTrip(
  t: Trip,
  day: number | null,
  request: string,
  signal: AbortSignal,
  catalogue: import("../map/catalogue").Catalogue = spots,
) {
  const res = await fetch("/api/trips/generate", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      guide: t.guide,
      start: t.start,
      days: t.days,
      people: t.people,
      budget: t.budget,
      spent: spent(t),
      prefs: t.preferences ?? [],
      day,
      request,
      schedule: t.items.map((i) => ({
        day: i.day,
        until: i.until,
        type: i.type,
        spot: i.spot,
        area: i.area,
        time: i.time,
        end: i.end,
        cost: i.cost,
        done: !!i.done,
        fixed: protectedItem(i),
      })),
    }),
  });
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "AI limit reached. Use local suggestions."
        : "AI unavailable. Try local planning instead.",
    );
  const { order } = await res.json();
  if (
    !Array.isArray(order) ||
    !order.length ||
    new Set(order).size !== order.length ||
    !order.every((id) => catalogue.some((s) => s.id === id))
  )
    throw Error("Invalid AI response.");
  return order as string[];
}
