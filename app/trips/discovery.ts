import { visitFits } from "../map/visit";
import type { Catalogue, Destination } from "../map/catalogue";
import { blank, empty, shift, type Item, type Trip } from "./model";
import { city, inReach, km, spots, type Guide } from "./sri-lanka";
import { hotelDay, locate, type Point } from "./route-points";
export const spent = (t: Trip) => t.items.reduce((sum, i) => sum + (i.spent ?? 0), 0);
export const protectedItem = (i: Item) =>
  !!(i.locked || i.done || i.booked || i.confirmed || i.spent !== undefined || i.until !== i.day);
export const changeable = (i: Item) =>
  !protectedItem(i) && ["Food", "Activity", "Other"].includes(i.type);
export const dayCity = (t: Trip, d: number) =>
  t.guide?.stops[Math.floor((d * t.guide.stops.length) / t.days)];
export const status = (
  t: Trip,
  today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" }),
) =>
  t.draft
    ? "Draft"
    : t.start > today
      ? "Upcoming"
      : shift(t.start, t.days - 1) < today
        ? "Completed"
        : "Ongoing";
export const offerQuery = (t: Trip, d: number) => ({
  destinationId: dayCity(t, d),
  date: shift(t.start, d),
  availableLKR: t.budget ? Math.max(0, t.budget - spent(t)) : null,
  people: t.people,
});
const time = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
export function transit(a: Point, b: Point, mode: string, people: number) {
  const distance = km(a, b) * 1.35;
  const speed = mode === "Car" || mode === "Van" ? 38 : 28;
  const fare = mode === "Train" || mode === "Bus" ? 5 * people : mode === "Tuk-tuk" ? 95 : 125;
  return {
    duration: Math.max(15, Math.ceil((distance / speed) * 4) * 15),
    cost: Math.round((distance * fare) / 50) * 50,
  };
}
export function foundation(
  g: Guide,
  start: string,
  days: number,
  people: number,
  budget: number,
  preferences: string[],
  manual = false,
): Trip {
  const t: Trip = {
    ...blank,
    guide: g,
    start,
    days,
    people,
    budget,
    preferences,
    id: crypto.randomUUID(),
    name: g.stops.map((id) => city(id).name).join(" → "),
    items: [],
    home: { place: city(g.origin).name, pin: city(g.origin).pin, time: "07:00", previous: false },
    notes: g.request,
  };
  if (manual) return t;
  for (let day = 0; day < days; day++) {
    const area = dayCity(t, day)!,
      c = city(area),
      prev = city(day ? dayCity(t, day - 1)! : g.origin);
    const add = (p: Partial<Item>) =>
      t.items.push({
        ...empty,
        id: crypto.randomUUID(),
        from: c.name,
        area,
        day,
        until: day,
        ...p,
      });
    const travel = transit(prev.pin, c.pin, g.mode, people);
    const arrival = prev === c ? 480 : 420 + travel.duration;
    if (prev !== c)
      add({
        type: "Transport",
        title: g.mode + " · ~" + travel.duration + " min",
        from: prev.name,
        to: c.name,
        time: "07:00",
        end: time(arrival),
        cost: travel.cost,
        notes: "Approximate journey. Check route and connections.",
      });
    if (day < days - 1 && (!day || prev !== c)) {
      let until = day + 1;
      while (until < days - 1 && dayCity(t, until) === area) until++;
      add({
        type: "Stay",
        title:
          (/pool/i.test(g.request)
            ? "Hotel with pool"
            : budget && budget / days / people < 7000
              ? "Guesthouse"
              : "Hotel") +
          " near " +
          c.name +
          " centre",
        time: time(Math.max(840, arrival + 15)),
        // Leaving for the next town starts at 07:00, on the last day too.
        end: dayCity(t, until) === area ? "10:00" : "06:30",
        until,
        cost:
          (until - day) *
          Math.ceil(people / 2) *
          (budget && budget / days / people < 7000 ? 5500 : 11000),
        notes: "Suggested area only. Confirm availability and amenities.",
      });
    }
    if (arrival <= 705)
      add({
        type: "Food",
        title: "Lunch · rice and curry in " + c.name,
        time: "12:30",
        end: "13:15",
        cost: 800 * people,
        notes: "Estimated meal allowance.",
      });
    add({
      type: "Food",
      title: "Dinner · local restaurant in " + c.name,
      time: time(Math.max(1140, arrival + 45)),
      cost: 1200 * people,
      notes: "Meal allowance. Choose a restaurant locally.",
    });
  }
  return t;
}
export function visitSlot(s: Destination) {
  const v = s.visit,
    duration = v?.duration ?? 90;
  const start = Math.max(
    v?.opens ? minutes(v.opens) : 0,
    Math.min(
      630,
      v?.last ? minutes(v.last) : 1440,
      (v?.closes ? minutes(v.closes) : 1440) - duration,
    ),
  );
  return {
    time: time(start),
    end: start + duration < 1440 ? time(start + duration) : "",
    closes: v?.closes,
  };
}
export function candidates(
  t: Trip,
  day: number,
  request = "",
  exclude = t.items,
  catalogue: Catalogue = spots,
) {
  const area = dayCity(t, day);
  const hotel = hotelDay(t.items, day);
  const base = hotel.finish ?? hotel.start;
  const pin =
    (base?.area === area ? base?.fromPin : undefined) ?? (area ? city(area).pin : undefined);
  const text = [...(t.preferences ?? []), t.guide?.request, request].join(" ").toLowerCase();
  const low = /low walking|elderly|avoid long walks|limited mobility/.test(text);
  const cheap =
    /cheap|budget|reduce|less expensive/.test(text) ||
    (!!t.budget && t.budget - spent(t) < 5000 * t.people);
  return catalogue
    .filter(
      (s) =>
        !!area &&
        inReach(area, s) &&
        visitFits(s.visit, shift(t.start, day)) &&
        !exclude.some((i) => i.spot === s.id || i.title === s.title) &&
        (!low || !/(peak|fortress|bridge|rock|cave|leap)/i.test(s.title)),
    )
    .map((s) => {
      const distance = pin ? km(pin, s.pin) : 0;
      const score =
        s.tags
          .toLowerCase()
          .split(" ")
          .filter((x) => text.includes(x.replace(/s$/, ""))).length *
          10 +
        (/child|kids/.test(text) && s.tags.includes("Family") ? 15 : 0) -
        (cheap ? s.fee / 150 : 0) -
        distance / 5;
      return { ...s, distance, score };
    })
    .sort((a, b) => b.score - a.score);
}
export function generateDay(
  t: Trip,
  day: number,
  request = "",
  order?: string[],
  keep: string[] = [],
  initial = false,
  catalogue: Catalogue = spots,
) {
  const area = dayCity(t, day);
  if (!area) return t.items;
  const adding = /\badd\b/i.test(request);
  const preserve = (i: Item) =>
    adding ||
    i.day !== day ||
    i.type !== "Activity" ||
    !!i.offerId ||
    protectedItem(i) ||
    keep.includes(i.id) ||
    (/afternoon/i.test(request) && i.time < "12:00");
  const fixed = t.items.filter(preserve);
  const old = t.items.filter((i) => !preserve(i));
  const options = candidates(t, day, request, t.items, catalogue);
  const ranked = order
    ? order.map((id) => options.find((s) => s.id === id)).filter((s) => !!s)
    : options;
  const busy = fixed.filter((i) => i.day === day || (i.type === "Stay" && i.until === day));
  const pace = /relax|slow|rest/i.test(request + " " + t.guide?.request) ? 1 : t.guide!.pace;
  const daysLeft = Array.from({ length: t.days - day }, (_, k) => dayCity(t, day + k)).filter(
    (id) => id === area,
  ).length;
  const available = initial ? Math.max(1, Math.ceil((options.length - 1) / daysLeft)) : pace;
  const count = adding
    ? 1
    : Math.min(available, Math.max(0, pace - busy.filter((i) => i.type === "Activity").length));
  if (adding && /waterfall/i.test(request) && !ranked.some((s) => s.tags.includes("Waterfalls")))
    return t.items;
  if (adding && /waterfall/i.test(request))
    ranked.sort(
      (a, b) => Number(b.tags.includes("Waterfalls")) - Number(a.tags.includes("Waterfalls")),
    );

  const result: Item[] = [];
  const arrival = Math.max(
    480,
    ...busy.filter((i) => i.type === "Transport" && i.end).map((i) => minutes(i.end) + 30),
  );
  const occupied = busy.map((i) => {
    const start = minutes(i.day === day ? i.time : i.end);
    return [start, i.day === i.until && i.end ? minutes(i.end) : start + 45];
  });
  const availableAt = (duration: number, starts = [540, 630, 840, 930, 1020]) =>
    starts.filter(
      (m) =>
        m >= arrival &&
        (!/afternoon/i.test(request) || m >= 720) &&
        !occupied.some(([a, b]) => m < b && m + duration > a),
    );
  // Time to reach a visit from the plan before it, and the plan after it from the visit.
  const reachable = (pin: Point, m: number, duration: number, spare: number) =>
    busy.every((i) => {
      if (i.type === "Stay" && i.day === day && minutes(i.time) < m) {
        // Checking in takes half an hour, and the sight may be in the next town.
        const hotel = i.fromPin ?? locate(i.from);
        const leg =
          hotel && km(hotel, pin) > 0 ? transit(hotel, pin, t.guide!.mode, 1).duration : 0;
        return m - minutes(i.time) - 30 >= leg;
      }
      if (i.type === "Stay" || i.day !== i.until || !i.time) return true;
      const before = minutes(i.time) < m;
      const place = before && i.to ? (i.toPin ?? locate(i.to)) : (i.fromPin ?? locate(i.from));
      const leg = place && km(place, pin) > 0 ? transit(place, pin, t.guide!.mode, 1).duration : 0;
      const gap = before ? m - minutes(i.end || i.time) : minutes(i.time) - m - duration;
      return gap >= leg + (leg ? spare : 0) + ((!before && i.parking) || 0);
    });
  const hotel = hotelDay(t.items, day);
  const startingPin = hotel.start?.area === area ? hotel.start.fromPin : undefined;
  let last = startingPin ?? city(area).pin,
    lastEnd = arrival - 30;
  for (const s of ranked) {
    if (result.length >= count) break;
    if (adding && /waterfall/i.test(request) && !s.tags.includes("Waterfalls")) continue;
    const leg = transit(last, s.pin, t.guide!.mode, t.people);
    const duration = s.visit?.duration ?? 90;
    const v = s.visit;
    const starts =
      v && (v.opens || v.closes || v.last || v.duration)
        ? [
            ...new Set([
              ...(v.opens ? [minutes(v.opens)] : []),
              ...Array.from({ length: 64 }, (_, i) => 480 + i * 15),
            ]),
          ].sort((a, b) => a - b)
        : undefined;
    const open = availableAt(duration, starts).filter(
      (x) =>
        x >= lastEnd + leg.duration &&
        x + duration < 1440 &&
        visitFits(v, shift(t.start, day), x, duration),
    );
    // Leave a little spare time, as real roads can be slower than the estimate.
    const m =
      open.find((x) => reachable(s.pin, x, duration, 15)) ??
      open.find((x) => reachable(s.pin, x, duration, 0)) ??
      // A place the traveller chose is still added; the day then shows a timing warning.
      (order || adding ? open[0] : undefined);
    if (!m) continue;
    result.push({
      ...empty,
      id: crypto.randomUUID(),
      area,
      spot: s.id,
      day,
      until: day,
      time: time(m),
      end: time(m + duration),
      closes: s.visit?.closes,
      title: s.title,
      from: s.title + ", " + city(area).name,
      fromPin: s.pin,
      cost: s.fee * t.people + leg.cost,
      notes:
        "~" +
        leg.duration +
        " min travel from " +
        (result.length ? "previous attraction" : startingPin ? "hotel" : "city centre") +
        " · travel included" +
        (s.visit?.entryNotApplicable
          ? " · entry fee not applicable"
          : s.unknownFee
            ? " · entry fee unknown"
            : s.visit?.local !== undefined
              ? " · local adult rate"
              : " · estimated allowance"),
    });
    last = s.pin;
    lastEnd = m + duration;
  }
  if (!result.length && initial)
    return [
      ...fixed,
      {
        ...empty,
        id: crypto.randomUUID(),
        area,
        day,
        until: day,
        title: "Free time in " + city(area).name,
        from: city(area).name,
        type: "Other" as const,
        time: time(availableAt(90)[0] ?? arrival),
      },
    ];
  return result.length
    ? [...fixed, ...result]
    : old.length && pace === 1 && count === 0
      ? fixed
      : t.items;
}
export function nearby(t: Trip, plans: Item[], catalogue: Catalogue = spots) {
  if (!plans.length) return;
  const anchor = plans[0],
    origin = anchor.fromPin ?? locate(anchor.from);
  return {
    choices: candidates(t, anchor.day, "", t.items, catalogue)
      .filter(
        (s) =>
          !anchor.time ||
          visitFits(
            s.visit,
            shift(t.start, anchor.day),
            minutes(anchor.time),
            s.visit?.duration ?? (anchor.end ? minutes(anchor.end) - minutes(anchor.time) : 90),
          ),
      )
      .slice(0, 3)
      .map((s) => ({
        distance: origin ? km(origin, s.pin) : s.distance,
        item: {
          ...empty,
          day: anchor.day,
          closes: s.visit?.closes,
          end:
            anchor.time && s.visit?.duration
              ? time(minutes(anchor.time) + s.visit.duration)
              : anchor.end,
          until: anchor.day,
          area: s.area,
          spot: s.id,
          title: s.title,
          from: s.title + ", " + city(s.area).name,
          fromPin: s.pin,
          cost: s.fee * t.people,
        },
      })),
  };
}
