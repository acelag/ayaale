import { shortName, type holidays } from "./holidays";
import type { LongWeekend } from "./long-weekends";
import "./calendar.css";
export const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2026, i, 1).toLocaleString("en-GB", { month: "long" }),
);
export const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function MonthGrid({
  year,
  month: m,
  list,
  today,
  selected,
  select,
  breaks,
  found,
  picker = false,
  minimum,
  maximum,
}: {
  year: number;
  month: number;
  list: ReturnType<typeof holidays>;
  today: string;
  selected: number;
  select: (day: number) => void;
  breaks: LongWeekend[];
  found?: LongWeekend;
  picker?: boolean;
  minimum?: string;
  maximum?: string;
}) {
  const offset = (new Date(year, m, 1).getDay() + 6) % 7;
  const days = new Date(year, m + 1, 0).getDate();
  const month = year + "-" + String(m + 1).padStart(2, "0");
  // In the date picker, Tab reaches one day and the arrow keys move between them.
  const reached = selected || (minimum?.startsWith(month) ? Number(minimum.slice(8)) : 1);
  return (
    <div className="cal-grid">
      {weekdays.map((w) => (
        <strong key={w}>{w}</strong>
      ))}
      {Array.from({ length: offset }, (_, i) => (
        <span key={-i - 1} />
      ))}
      {Array.from({ length: days }, (_, i) => {
        const day = i + 1,
          items = list.filter((e) => e.day === day);

        const weekend = (offset + i) % 7 >= 5;
        const date = [year, m + 1, day].map((n) => String(n).padStart(2, "0")).join("-");
        const now = today === date;
        const toTake = found?.leave === date;
        const long =
          !toTake &&
          [...breaks, ...(found ? [found] : [])].some((w) => w.start <= date && date <= w.end);
        return (
          <button
            key={day}
            type="button"
            data-date={picker ? date : undefined}
            tabIndex={picker && day !== reached ? -1 : undefined}
            title={items.map((e) => e.name).join(" · ") || undefined}
            disabled={
              picker
                ? (!!minimum && date < minimum) || (!!maximum && date > maximum)
                : !items.length
            }
            className={
              (items.length ? "cal-event" : weekend ? "cal-weekend" : "") +
              (long ? " cal-long" : "") +
              (toTake ? " cal-leave" : "")
            }
            aria-current={now ? "date" : undefined}
            aria-pressed={picker || items.length ? selected === day : undefined}
            aria-label={[
              day + " " + months[m],
              ...items.map((e) => (e.mercantile ? e.name + ", mercantile holiday" : e.name)),
              weekend ? "Bank holiday" : "",
              long ? "Long weekend" : "",
              toTake ? "Day of leave" : "",
            ].join(" ")}
            onClick={() => select(!picker && selected === day ? 0 : day)}
          >
            <b>{day}</b>
            {items.map((e) => (
              <i key={e.name} className={e.poya ? "moon" : ""} />
            ))}
            {items.some((e) => e.mercantile) && <i className="mercantile" />}
            {items.map((e) => (
              <span key={"name-" + e.name} className="cal-name">
                {shortName(e.name)}
              </span>
            ))}
          </button>
        );
      })}
    </div>
  );
}
