import { holidays, sources, type Year } from "./holidays";

export type LongWeekend = {
  start: string;
  end: string;
  days: number;
  names: string[];
  /** Whether the weekday holidays are also mercantile, for private-sector workers. */
  mercantile: "all" | "some" | "none";
};
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
const day = 86400000;
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / day);

/** Three or more days off in a row, made of weekends and holidays, in date order. */
export function longWeekends(mercantileOnly = false): LongWeekend[] {
  const years = Object.keys(sources).map(Number) as Year[];
  const off = new Map<string, { names: string[]; mercantile: boolean }>();
  for (const year of years)
    for (const e of holidays(year)) {
      if (mercantileOnly && !e.mercantile) continue;
      const date = iso(Date.UTC(year, e.month - 1, e.day));
      const seen = off.get(date) ?? { names: [], mercantile: false };
      off.set(date, {
        names: [...seen.names, e.name],
        mercantile: seen.mercantile || e.mercantile,
      });
    }
  const found: LongWeekend[] = [];
  let run: string[] = [];
  const last = Date.UTC(Math.max(...years) + 1, 0, 7);
  for (let time = Date.UTC(Math.min(...years), 0, 1); time <= last; time += day) {
    const date = iso(time);
    const weekend = [0, 6].includes(new Date(time).getUTCDay());
    if (weekend || off.has(date)) {
      run.push(date);
      continue;
    }
    if (run.length >= 3) {
      const weekdays = run.filter((d) => ![0, 6].includes(new Date(d).getUTCDay()));
      const paid = weekdays.filter((d) => off.get(d)?.mercantile).length;
      found.push({
        start: run[0],
        end: run[run.length - 1],
        days: run.length,
        names: run.flatMap((d) => off.get(d)?.names ?? []),
        mercantile: paid === weekdays.length ? "all" : paid ? "some" : "none",
      });
    }
    run = [];
  }
  return found;
}
/** Long weekends that have not finished yet. */
export const upcoming = (list: LongWeekend[], today: string) => list.filter((w) => w.end >= today);
export function countdown({ start }: LongWeekend, today: string) {
  const days = daysBetween(today, start);
  return days <= 0 ? "Happening now" : days === 1 ? "Tomorrow" : "In " + days + " days";
}
export const whoIsOff = ({ mercantile }: LongWeekend) =>
  mercantile === "all"
    ? "Public, bank and mercantile holiday"
    : mercantile === "some"
      ? "Only some days are mercantile holidays"
      : "Public and bank holiday, not mercantile";
/** Opens the planner's new trip form with the days that are left. */
export function planLink(w: LongWeekend, today: string) {
  const start = w.start > today ? w.start : today;
  return (
    "/trips#" +
    new URLSearchParams({ start, days: String(daysBetween(start, w.end) + 1) }).toString()
  );
}
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });
export function rangeLabel({ start, end }: LongWeekend, short = false) {
  const month = short ? "short" : "long";
  const weekday = short ? undefined : "short";
  const same = start.slice(0, 7) === end.slice(0, 7);
  // Built by hand because browsers place the comma after a weekday differently.
  const part = (date: string, withMonth: boolean) =>
    [
      weekday && format(date, { weekday }),
      Number(date.slice(8)),
      withMonth && format(date, { month }),
    ]
      .filter(Boolean)
      .join(" ");
  return part(start, !same) + " – " + part(end, true) + " " + end.slice(0, 4);
}
