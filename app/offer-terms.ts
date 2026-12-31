import { price, type Hotel } from "./card";
import { packageNights } from "./offer-sold";
export type Terms = {
  min?: number;
  max?: number;
  capacity?: number;
  extra?: number;
  duration?: number;
  opens?: string;
  closes?: string;
  excluded?: string;
  weekdays?: number[];
  conditions?: string;
};
export const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const dates = (s = "") => s.split(/[,\s]+/).filter(Boolean);
export function termsError(t: Terms | undefined) {
  if (t === undefined) return "";
  if (
    !t ||
    typeof t !== "object" ||
    Array.isArray(t) ||
    Object.keys(t).some(
      (k) =>
        ![
          "min",
          "max",
          "capacity",
          "extra",
          "duration",
          "opens",
          "closes",
          "excluded",
          "weekdays",
          "conditions",
        ].includes(k),
    )
  )
    return "Check the offer conditions.";
  for (const k of ["min", "max", "capacity", "duration", "extra"] as const) {
    const n = t[k];
    if (
      n !== undefined &&
      (!Number.isFinite(n) ||
        n < (k === "extra" ? 0 : 1) ||
        n > (k === "duration" ? 1440 : k === "extra" ? 1e8 : 10000) ||
        (k !== "extra" && !Number.isInteger(n)))
    )
      return "Check group size, duration and extra charges.";
  }
  if (t.min && t.max && t.min > t.max) return "Minimum group size exceeds the maximum.";
  for (const v of [t.opens, t.closes])
    if (v !== undefined && (typeof v !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)))
      return "Check service times.";
  if (!!t.opens !== !!t.closes) return "Enter both service times, or leave both empty.";
  if (t.opens && t.closes) {
    if (t.closes <= t.opens && t.closes > latestClose)
      return "Service ends before it starts. Closing after midnight can be up to 6 am.";
    if (closing(t.opens, t.closes) - minutes(t.opens) < (t.duration ?? 1))
      return "Choose a service window long enough for the visit.";
  }
  if (
    t.weekdays !== undefined &&
    (!Array.isArray(t.weekdays) ||
      t.weekdays.length > 7 ||
      t.weekdays.some((d) => !Number.isInteger(d) || d < 0 || d > 6))
  )
    return "Invalid excluded weekday.";
  if (
    t.excluded !== undefined &&
    (typeof t.excluded !== "string" ||
      t.excluded.length > 1200 ||
      dates(t.excluded).some(
        (d) =>
          !/^\d{4}-\d\d-\d\d$/.test(d) ||
          !Number.isFinite(Date.parse(d)) ||
          !new Date(d).toISOString().startsWith(d),
      ))
  )
    return "Enter excluded dates as YYYY-MM-DD, separated by commas.";
  if (t.conditions !== undefined && (typeof t.conditions !== "string" || t.conditions.length > 400))
    return "Keep additional conditions under 401 characters.";
  return "";
}
export const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
/** A closing time this early belongs to the next day when service starts later than it. */
const latestClose = "06:00";
/** Minutes from the start of the day, which pass 1440 when service ends after midnight. */
const closing = (opens: string, closes: string) => minutes(closes) + (closes <= opens ? 1440 : 0);
/** Such as "18:00 to 23:00" or "18:00 to 01:00 the next day". */
export const serviceHours = ({ opens = "", closes = "" }: Terms) =>
  opens +
  " to " +
  (closes === "00:00" ? "midnight" : closes + (closes <= opens ? " the next day" : ""));
export const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
export const localDate = (n: number) => new Date(n + 19800000).toISOString().slice(0, 10);
export const isStay = (h: Hotel) => !h.kind || h.kind === "Stays";
export function quote(h: Hotel, people: number, nights = 1) {
  // Rooms, villas or packages, whichever this offer sells.
  const rooms = Math.ceil(people / (h.sold?.guests ?? h.terms?.capacity ?? 2));
  const units = h.sold?.by === "package" ? rooms : isStay(h) ? rooms * nights : people;
  const extra = h.terms?.extra ?? 0;
  return { rooms, units, extra, total: Math.round((price(h) * units + extra) * 100) / 100 };
}
/** What the total is made of, such as "2 rooms × 3 nights" or "1 package for 10 guests". */
export function basis(h: Hotel, people: number, nights = 1) {
  const count = (n: number, one: string) => n + " " + one + (n === 1 ? "" : "s");
  const { rooms } = quote(h, people, nights);
  if (h.sold?.by === "package")
    return count(rooms, "package") + " for up to " + count(h.sold.guests, "guest");
  if (!isStay(h)) return people + (people === 1 ? " person" : " people");
  return count(rooms, h.sold ? "villa" : "room") + " × " + count(nights, "night");
}
export function service(h: Hotel) {
  const t = h.terms;
  const label = [h.meal, h.room, h.name].join(" ").toLowerCase();
  const [a, b] =
    h.kind === "Day Outs"
      ? [540, 1080]
      : /brunch/.test(label)
        ? [600, 840]
        : /breakfast/.test(label)
          ? [420, 630]
          : /lunch/.test(label)
            ? [690, 900]
            : /high tea|afternoon tea/.test(label)
              ? [870, 1080]
              : /dinner/.test(label)
                ? [1080, 1320]
                : [660, 1260];
  return {
    start: t?.opens ? minutes(t.opens) : a,
    finish: t?.closes ? closing(t.opens ?? "", t.closes) : b,
    duration: t?.duration ?? (h.kind === "Day Outs" ? 180 : 60),
  };
}
export function restriction(
  h: Hotel,
  people: number,
  date: string,
  nights = 1,
  at?: string,
  end?: string,
) {
  const t = h.terms;
  if (h.enabled === false) return "Offer paused.";
  if (t?.min && people < t.min) return "Requires at least " + t.min + " people.";
  if (t?.max && people > t.max) return "Maximum group size is " + t.max + ".";
  if (h.starts && date < localDate(h.starts)) return "Offer has not started.";
  const fixed = packageNights(h);
  if (fixed && nights !== fixed)
    return "This package is for " + fixed + (fixed === 1 ? " night." : " nights.");
  for (let i = 0; i < nights; i++) {
    const d = new Date(Date.parse(date) + i * 86400000),
      iso = d.toISOString().slice(0, 10);
    if (iso > localDate(h.expires)) return "Offer expires before this visit ends.";
    if (t?.weekdays?.includes(d.getUTCDay()) || dates(t?.excluded).includes(iso))
      return "Offer excludes " + iso + ".";
  }
  if (at && !isStay(h)) {
    const w = service(h),
      start = minutes(at),
      finish = end ? minutes(end) + (w.finish > 1440 && end <= at ? 1440 : 0) : start + w.duration;
    const stamp = Date.parse(date + "T00:00:00+05:30");
    if ((h.starts && stamp + start * 60000 < h.starts) || stamp + finish * 60000 > h.expires)
      return "Outside offer validity.";
    if (
      (t?.opens && (start < w.start || finish > w.finish)) ||
      (t?.duration && finish - start < t.duration)
    )
      return "Outside the hotel's service hours or required duration.";
  }
  return "";
}
