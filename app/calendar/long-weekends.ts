import { holidays, sources, type Year } from "./holidays";

export type LongWeekend = {
  start: string;
  end: string;
  days: number;
  names: string[];
  /** Whether the weekday holidays are also mercantile, for private-sector workers. */
  mercantile: "all" | "some" | "none";
  /** The working day to take off, when the break needs one. */
  leave?: string;
};
/** Tells apart breaks that start on the same day. */
export const breakKey = ({ start, end }: LongWeekend) => start + "_" + end;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
const day = 86400000;
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / day);

type Holidays = Map<string, { names: string[]; mercantile: boolean }>;
const isWeekend = (date: string) => [0, 6].includes(new Date(date).getUTCDay());
function summary(dates: string[], off: Holidays, leave?: string): LongWeekend {
  const weekdays = dates.filter((d) => !isWeekend(d) && d !== leave);
  const paid = weekdays.filter((d) => off.get(d)?.mercantile).length;
  return {
    start: dates[0],
    end: dates[dates.length - 1],
    days: dates.length,
    names: dates.flatMap((d) => off.get(d)?.names ?? []),
    mercantile: paid === weekdays.length ? "all" : paid ? "some" : "none",
    ...(leave && { leave }),
  };
}
/** Every run of days off, single days included, in date order. */
function daysOff(mercantileOnly: boolean) {
  const years = Object.keys(sources).map(Number) as Year[];
  const off: Holidays = new Map();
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
  const runs: string[][] = [];
  let run: string[] = [];
  const last = Date.UTC(Math.max(...years) + 1, 0, 7);
  for (let time = Date.UTC(Math.min(...years), 0, 1); time <= last; time += day) {
    const date = iso(time);
    if (isWeekend(date) || off.has(date)) {
      run.push(date);
      continue;
    }
    if (run.length) runs.push(run);
    run = [];
  }
  return { runs, off };
}
/** Three or more days off in a row, made of weekends and holidays, in date order. */
export function longWeekends(mercantileOnly = false): LongWeekend[] {
  const { runs, off } = daysOff(mercantileOnly);
  return runs.filter((run) => run.length >= 3).map((run) => summary(run, off));
}
/** Breaks of four or more days that need one working day of leave, in date order. */
export function leaveBreaks(mercantileOnly = false): LongWeekend[] {
  const { runs, off } = daysOff(mercantileOnly);
  return runs.slice(1).flatMap((run, i) => {
    const before = runs[i];
    const leave = iso(Date.parse(before[before.length - 1]) + day);
    if (daysBetween(leave, run[0]) !== 1 || before.length + run.length < 3) return [];
    return [summary([...before, leave, ...run], off, leave)];
  });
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
/** "Fri 5 Feb" */
export const leaveLabel = (leave: string) =>
  ["weekday", "day", "month"]
    .map((part) => format(leave, { [part]: part === "day" ? "numeric" : "short" }))
    .join(" ");
