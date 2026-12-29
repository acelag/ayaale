import { sources } from "./holidays";
import { breakKey, type LongWeekend } from "./long-weekends";

const years = Object.keys(sources).map(Number);
const first = years[0];
/** Months since the first January on the calendar. */
export const lastPeriod = years.length * 12 - 1;
export const periodOf = (date: string) => {
  const [year, month] = date.split("-").map(Number);
  return Math.min(lastPeriod, Math.max(0, (year - first) * 12 + month - 1));
};

/** What the calendar shows, kept in its address so reloads and shared links return to it. */
export function readCalendar(params: { get(name: string): string | null }, today: string) {
  const year = Number(params.get("year"));
  const annual = years.includes(year);
  const month = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(params.get("month") ?? "");
  const from = annual
    ? today.startsWith(year + "-")
      ? today
      : year + "-01"
    : month && years.includes(Number(month[1]))
      ? month[0]
      : today;
  return {
    period: periodOf(from),
    annual,
    mercantileOnly: params.get("mercantile") === "1",
    dates: (params.get("dates") ?? "").slice(0, 30),
  };
}
export function calendarAddress(
  state: { period: number; annual: boolean; mercantileOnly: boolean; chosen?: LongWeekend },
  today: string,
) {
  const { period, annual, mercantileOnly, chosen } = state;
  const params = new URLSearchParams();
  const year = String(first + Math.floor(period / 12));
  if (annual) params.set("year", year);
  else if (period !== periodOf(today))
    params.set("month", year + "-" + String((period % 12) + 1).padStart(2, "0"));
  if (mercantileOnly) params.set("mercantile", "1");
  if (chosen) params.set("dates", breakKey(chosen));
  const search = params.toString();
  return "/calendar" + (search && "?" + search);
}
