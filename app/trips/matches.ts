import type { Hotel } from "../card";
import { nearbyOffers, nearbyKm } from "../map/nearby";
import { clock, localDate, minutes, quote, restriction, service } from "../offer-terms";
import { buildItem } from "./additions";
import { dayCity, protectedItem, transit } from "./discovery";
import { shift, type Item, type Trip } from "./model";
import { locate, type Point } from "./route-points";
import { city, km } from "./sri-lanka";
import { whereabouts } from "./where";
import { chooseOffer, stayOffers, type OpenStay } from "./stay-offers";
import { routeKey, type LegTimes } from "./roads";

export type Match = {
  offer: Hotel;
  time: string;
  end: string;
  extraMinutes: number;
  route: string;
  exact: boolean;
  cost: number;
  delta: number;
  replace?: Item;
  stay?: OpenStay;
  score: number;
};
export const hiddenKey = (t: Trip, day: number, id: string) => shift(t.start, day) + "/" + id;
export const planned = (t: Trip) => t.items.reduce((sum, i) => sum + i.cost, 0);
const from = (i: Item) => i.fromPin ?? locate(i.from || "");
const to = (i: Item) => i.toPin ?? (i.to ? locate(i.to) : from(i));
const byTime = (a: Item, b: Item) => a.time.localeCompare(b.time);
const placeholder = (i: Item) =>
  i.type === "Food" &&
  !protectedItem(i) &&
  !i.fromPin &&
  ((i.title.startsWith("Lunch · rice and curry in ") && i.notes === "Estimated meal allowance.") ||
    (i.title.startsWith("Dinner · local restaurant in ") &&
      i.notes === "Meal allowance. Choose a restaurant locally."));
export function savedWarning(t: Trip, i: Item, offers: Hotel[] | undefined, now: number) {
  if (!i.offerId || shift(t.start, i.until) < localDate(now)) return "";
  if (!offers) return "Offer status unavailable. Confirm with the venue.";
  const h = offers.find((h) => h.id === i.offerId);
  if (!h || h.expires <= now) return "This offer is no longer available. Check with the venue.";
  const nights = Math.max(1, i.until - i.day);
  const issue = restriction(h, t.people, shift(t.start, i.day), nights, i.time, i.end);
  if (issue) return issue;
  if ((h.kind === "Dining" ? "Food" : h.kind === "Day Outs" ? "Activity" : "Stay") !== i.type)
    return "Package type changed. Recheck the offer.";
  if (!i.confirmed && quote(h, t.people, nights).total !== i.cost)
    return "Group price has changed. Recheck the estimate.";
  return "";
}
export function matches(
  t: Trip,
  day: number,
  offers: Hotel[],
  now: number,
  stay?: OpenStay,
  onlyStays = false,
  roads?: LegTimes,
) {
  const date = shift(t.start, day);
  if (date < localDate(now)) return [];
  const area = dayCity(t, day) ?? stay?.area;
  const plans = t.items.filter((i) => i.day === day).sort(byTime);
  const center = area
    ? city(area).pin
    : (plans.map(from).find(Boolean) ?? whereabouts(t, day)?.pin);
  if (!center) return [];
  const list = offers.filter(
    (h) =>
      h.expires > now &&
      !t.dismissedOffers?.includes(hiddenKey(t, day, h.id)) &&
      !plans.some((i) => i.offerId === h.id),
  );
  const mode = t.guide?.mode ?? "Car";
  function travel(a: Point, b: Point) {
    if (km(a, b) < 0.01) return 0;
    return (
      ((mode === "Car" || mode === "Van") && roads?.get(routeKey([a, b]))?.minutes) ||
      transit(a, b, mode, t.people).duration
    );
  }
  const result: Match[] = [];
  const remaining = t.budget - planned(t);
  function push(m: Omit<Match, "score">, fit: number) {
    const over = t.budget ? Math.max(0, m.delta - Math.max(0, remaining)) : 0;
    result.push({ ...m, score: m.extraMinutes + fit + over / 100 + m.delta / 2000 });
  }
  const startOfDay = Date.parse(date + "T00:00:00+05:30");
  const earliest = Math.max(360, Math.ceil((now - startOfDay) / 60000));
  const stops = plans.filter((i) => i.time);
  for (const i of t.items) {
    if (i.type === "Stay" || i.day >= day) continue;
    if (i.until > day) return [];
    if (i.until === day) stops.unshift({ ...i, time: "00:00", end: i.end || "23:59" });
  }

  const candidates = new Map<string, ReturnType<typeof nearbyOffers>[number]>();
  if (stay && stay.day === day)
    for (const n of stayOffers(t, stay, list, now)) candidates.set(n.offer.id, n);
  if (!onlyStays) {
    const anchors = [center, ...stops.map(from).filter((p): p is Point => !!p)];
    const valid = list.filter(
      (h) => (h.kind === "Dining" || h.kind === "Day Outs") && !restriction(h, t.people, date),
    );
    for (const [lat, lng] of anchors)
      for (const n of nearbyOffers({ lat, lng }, valid)) candidates.set(n.offer.id, n);
  }
  for (const { offer: h, exact } of candidates.values()) {
    const arrival = h.kind === "Dining" || h.kind === "Day Outs" ? undefined : stay;
    const booking = arrival ? chooseOffer(t, arrival, h) : undefined;
    const checkIn = Math.max(840, minutes(booking?.item.time || "14:00"));
    const w = booking ? { start: 840, finish: 1440, duration: 30 } : service(h);
    const pin = booking
      ? (booking.item.fromPin ?? center)
      : buildItem(t, { offer: h }, { day, nights: 0, time: "09:00" }).fromPin;
    if (!pin) continue;
    const meal =
      h.kind === "Dining"
        ? stops.find(
            (i) => placeholder(i) && minutes(i.time) >= w.start && minutes(i.time) < w.finish,
          )
        : undefined;
    const fixed = stops.filter((i) => i !== meal && i.id !== arrival?.item?.id);
    const cost = booking?.item.cost ?? quote(h, t.people).total;
    let best: Match | undefined;
    for (let k = 0; k <= fixed.length; k++) {
      const prev = fixed[k - 1],
        next = fixed[k];
      const a = prev ? (to(prev) ?? center) : center,
        b = next ? (from(next) ?? center) : undefined;
      if (!booking && km(a, pin) > nearbyKm && (!b || km(b, pin) > nearbyKm)) continue;
      const before = travel(a, pin),
        after = b ? Math.max(travel(pin, b), next.travel ?? 0) + (next.parking ?? 0) : 0;
      if (fixed.slice(0, k).some((i) => i.type !== "Stay" && i.until > day)) continue;
      const left = fixed
        .slice(0, k)
        .reduce(
          (last, i) =>
            i.type === "Stay"
              ? Math.max(last, minutes(i.time) + 30)
              : Math.max(last, minutes(i.time) + 1, i.end ? minutes(i.end) : minutes(i.time) + 60),
          360,
        );
      const right = next ? minutes(next.time) : booking ? 1440 : 1380;
      const start =
        Math.ceil(
          Math.max(
            w.start,
            Math.max(earliest, left) + before,
            Math.ceil(((h.starts ?? 0) - startOfDay) / 60000),
          ) / 5,
        ) * 5;
      const latest =
        Math.min(w.finish, right - after, Math.floor((h.expires - startOfDay) / 60000)) -
        w.duration;
      if (!Number.isFinite(start) || !Number.isFinite(latest) || start > latest) continue;
      const ideal = booking ? checkIn : meal ? minutes(meal.time) : w.start + 30;
      const at = Math.max(start, Math.min(ideal, latest));
      const end = at + w.duration;
      const extraMinutes = Math.max(0, before + after - (b ? travel(a, b) : 0));
      const score = extraMinutes + Math.abs(at - ideal) / 5;
      if (!best || score < best.score)
        best = {
          offer: h,
          time: clock(at),
          end: booking?.item.end ?? clock(end),
          stay: arrival,
          extraMinutes,
          route: [prev?.title ?? (area ? city(area).name : "Day start"), h.name, next?.title]
            .filter(Boolean)
            .join(" → "),
          exact,
          cost,
          delta: booking ? planned(booking.trip) - planned(t) : cost - (meal?.cost ?? 0),
          replace: meal,
          score,
        };
    }
    if (best) push(best, best.score - best.extraMinutes);
  }
  return result.sort((a, b) => a.score - b.score || a.cost - b.cost).slice(0, 3);
}
export function saveMatch(t: Trip, day: number, m: Match) {
  if (m.stay) return chooseOffer(t, m.stay, m.offer, m.time);
  const item = {
    ...buildItem(t, { offer: m.offer }, { day, nights: 0, time: m.time }),
    end: m.end,
  };
  return { trip: { ...t, items: [...t.items.filter((i) => i.id !== m.replace?.id), item] }, item };
}
