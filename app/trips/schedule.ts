import { routeKey, type LegTimes } from "./roads";
import { locate, type Point } from "./route-points";
import { transit } from "./discovery";
import { km } from "./sri-lanka";
import { amount, display, shift, type Item, type Trip } from "./model";

const minutes = (s: string) =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : NaN;
const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");

export function schedule(plans: Item[], mode = "Car", roads?: LegTimes) {
  const missing: [Point, Point][] = [];
  let routed = 0;
  const driving = mode === "Car" || mode === "Van";
  const stops = plans
    .filter((i) => (i.type === "Stay" || i.day === i.until) && Number.isFinite(minutes(i.time)))
    .sort((a, b) => a.time.localeCompare(b.time));
  const warnings: string[] = [];
  const journeys: string[] = [];
  let occupied = 0;
  for (const [index, i] of stops.entries()) {
    const prev = stops[index - 1];
    const start = minutes(i.time);
    const end = i.type === "Stay" ? start + 30 : minutes(i.end);
    const parking = i.parking ?? 0;
    let travel = i.travel;
    const a =
      prev?.toPin ?? (prev?.to ? locate(prev.to) : (prev?.fromPin ?? locate(prev?.from ?? "")));
    const b = i.fromPin ?? locate(i.from ?? "");
    if (
      travel === undefined &&
      a &&
      b &&
      prev.type !== "Flight" &&
      i.type !== "Flight" &&
      km(a, b) > 0
    ) {
      const road = driving ? roads?.get(routeKey([a, b])) : undefined;
      if (road) routed++;
      if (driving && !road) missing.push([a, b]);
      travel = road?.minutes ?? transit(a, b, mode, 1).duration;
      journeys.push(
        `${prev.title} → ${i.title} · ~${travel} min by ${mode.toLowerCase()} · ${road ? road.km.toFixed(1) + " km by road (OSRM, no live traffic)" : km(a, b).toFixed(1) + " km straight-line · rough estimate"}${parking ? " + " + parking + " min parking" : ""}`,
      );
    } else if (travel || parking)
      journeys.push(`${i.title} · ${travel ?? 0} min travel + ${parking} min parking`);
    const earliest = occupied + (travel ?? 0) + parking;
    if (earliest > start)
      warnings.push(
        `${i.title} needs ${earliest - start} more min before the start. Move it later or shorten the previous stop.`,
      );
    const close = minutes(i.closes ?? "");
    const duration = end > start ? end - start : 0;
    if (Math.max(start, earliest) + duration > close || Math.max(start, earliest) >= close) {
      warnings.push(
        `${i.title} closes at ${i.closes}. ${duration && close >= duration ? "Start by " + clock(close - duration) + " or choose another day." : "Choose an earlier visit."}`,
      );
    }
    occupied = Math.max(start, earliest) + duration;
  }
  return { warnings, journeys, missing, routed };
}

export function offlineCopy(trip: Trip, now = new Date(), roads?: LegTimes) {
  const saved = now.toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    dateStyle: "medium",
    timeStyle: "short",
  });
  return [
    trip.name,
    "Saved " + saved + " · Sri Lanka time",
    ...Array.from({ length: trip.days }, (_, day) => {
      const plans = trip.items
        .filter((i) => i.day === day)
        .sort((a, b) => a.time.localeCompare(b.time));
      const { warnings, journeys } = schedule(plans, trip.guide?.mode, roads);
      return [
        "Day " + (day + 1) + " · " + display(shift(trip.start, day)),
        ...plans.map((i) =>
          [
            [
              i.time || "Time not set",
              i.end && "– " + i.end,
              i.until > day && display(shift(trip.start, i.until)),
              i.title,
              i.booked && "· Booked",
            ]
              .filter(Boolean)
              .join(" "),
            [i.from, i.to].filter(Boolean).join(" → "),
            i.address,
            i.phone && "Tel " + i.phone,
            i.closes && "Closes " + i.closes,
            (i.confirmed ? "Confirmed " : "Estimate ") + amount(i.cost),
          ]
            .filter(Boolean)
            .join("\n"),
        ),
        ...journeys,
        ...warnings,
      ].join("\n");
    }),
  ].join("\n\n");
}
