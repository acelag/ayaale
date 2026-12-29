"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { calendarAddress, lastPeriod, periodOf, readCalendar } from "./address";
import { holidays, shortName, sources, type Year } from "./holidays";
import {
  breakKey,
  countdown,
  leaveBreaks,
  leaveLabel,
  longWeekends,
  planLink,
  rangeLabel,
  upcoming,
  whoIsOff,
  type LongWeekend,
} from "./long-weekends";
import WeekendOffers from "./offers";
import "./calendar.css";

const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2026, i, 1).toLocaleString("en-GB", { month: "long" }),
);
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function MiniMonth({
  year,
  month,
  events,
  today,
}: {
  year: Year;
  month: number;
  events: ReturnType<typeof holidays>;
  today: string;
}) {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const now = today.startsWith(year + "-" + String(month + 1).padStart(2, "0") + "-")
    ? Number(today.slice(8))
    : 0;
  // The button around this grid has a label that lists the holidays.
  return (
    <span className="cal-mini" aria-hidden="true">
      {weekdays.map((w) => (
        <small key={w}>{w[0]}</small>
      ))}
      {Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => {
        const items = events.filter((e) => e.month === month + 1 && e.day === i + 1);
        const kind = items.some((e) => e.poya)
          ? "moon"
          : items.length
            ? "holiday"
            : (offset + i) % 7 >= 5
              ? "weekend"
              : "";
        return (
          <span
            key={i}
            className={kind + (now === i + 1 ? " now" : "")}
            style={i ? undefined : { gridColumnStart: offset + 1 }}
          >
            {i + 1}
          </span>
        );
      })}
    </span>
  );
}
export default function Calendar({ today }: { today: string }) {
  const [yy, mm, dd] = today.split("-").map(Number);
  const supported = yy === 2026 || yy === 2027;
  const params = useSearchParams();
  const [opening] = useState(() => readCalendar(params, today));
  const [period, setPeriod] = useState(opening.period);
  const [annual, setAnnual] = useState(opening.annual);
  const [selected, select] = useState(0);
  const year: Year = period < 12 ? 2026 : 2027;
  const m = period % 12;
  const [mercantileOnly, setMercantileOnly] = useState(opening.mercantileOnly);
  const events = holidays(year).filter((e) => !mercantileOnly || e.mercantile);
  const list = events.filter((e) => annual || e.month === m + 1);
  const offset = (new Date(year, m, 1).getDay() + 6) % 7;
  const days = new Date(year, m + 1, 0).getDate();
  const current = year === yy && m + 1 === mm;
  const sheet = useRef<HTMLElement>(null);
  const breaks = useMemo(() => longWeekends(mercantileOnly), [mercantileOnly]);
  const [next, ...others] = upcoming(breaks, today);
  const later = others.slice(0, 4);
  const leave = useMemo(
    () => upcoming(leaveBreaks(mercantileOnly), today).filter((w) => w.leave! >= today),
    [mercantileOnly, today],
  );
  const [allLeave, setAllLeave] = useState(false);
  const [picked, pick] = useState(opening.dates);
  const found = [...later, ...leave].find((w) => breakKey(w) === picked);
  const chosen = found ?? next;
  const address = calendarAddress({ period, annual, mercantileOnly, chosen: found }, today);
  useEffect(() => {
    if (location.pathname !== "/calendar" || location.pathname + location.search === address)
      return;
    try {
      window.history.replaceState(null, "", address);
    } catch {
      // Browsers limit how often the address can change. The calendar still works.
    }
  }, [address, params]);
  function show(w: LongWeekend) {
    pick(breakKey(w));
    // A break that needs leave opens on the month of the day to take.
    go(periodOf(w.leave ?? w.start));
    setAnnual(false);
    sheet.current?.scrollIntoView({ block: "nearest" });
  }
  function go(p: number) {
    setPeriod(p);
    select(0);
  }
  return (
    <main className="holiday-page">
      <header>
        <div>
          <h1>Sri Lanka holiday calendar</h1>
          <p>Find Poya days, public holidays and your next long weekend.</p>
        </div>
        <div className="cal-switch">
          {["Month", "Year"].map((label, i) => (
            <button
              key={label}
              aria-pressed={annual === !!i}
              onClick={() => {
                setAnnual(!!i);
                select(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      {next && (
        <section className="cal-next" aria-labelledby="next-long-weekend">
          <div>
            <h2 id="next-long-weekend">
              Next {mercantileOnly ? "mercantile long weekend" : "long weekend"}
            </h2>
            <strong>{rangeLabel(next)}</strong>
            <p>
              {next.names.join(", ")} · {next.days} days · {countdown(next, today)}
            </p>
            <p>{whoIsOff(next)}</p>
          </div>
          <div className="cal-next-actions">
            <button type="button" onClick={() => show(next)}>
              Show on calendar
            </button>
            <Link href={planLink(next, today)}>Plan this weekend</Link>
          </div>
        </section>
      )}
      <div className="cal-layout">
        <section className="cal-sheet" ref={sheet}>
          <div className="cal-tools">
            <button
              aria-label={annual ? "Previous year" : "Previous month"}
              disabled={annual ? year === 2026 : period === 0}
              onClick={() => go(period - (annual ? 12 : 1))}
            >
              ‹
            </button>
            {!annual && (
              <select
                aria-label="Month"
                value={m}
                onChange={(e) => go(period - m + Number(e.target.value))}
              >
                {months.map((name, i) => (
                  <option key={name} value={i}>
                    {name}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label="Year"
              value={year}
              onChange={(e) => go((Number(e.target.value) - 2026) * 12 + m)}
            >
              {Object.keys(sources).map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
            <button
              aria-label={annual ? "Next year" : "Next month"}
              disabled={annual ? year === 2027 : period === lastPeriod}
              onClick={() => go(period + (annual ? 12 : 1))}
            >
              ›
            </button>
            {supported && (
              <button
                className="cal-today"
                onClick={() => {
                  go((yy - 2026) * 12 + mm - 1);
                  setAnnual(false);
                }}
              >
                Today
              </button>
            )}
          </div>
          <label className="cal-filter">
            <input
              type="checkbox"
              checked={mercantileOnly}
              onChange={(e) => {
                setMercantileOnly(e.target.checked);
                select(0);
              }}
            />
            Show only mercantile holidays
          </label>
          {annual ? (
            <>
              <div className="cal-months">
                {months.map((name, i) => (
                  <button
                    key={name}
                    aria-label={[
                      name + " " + year,
                      ...events
                        .filter((e) => e.month === i + 1)
                        .map((e) => e.day + " " + shortName(e.name)),
                    ].join(", ")}
                    onClick={() => {
                      go(period - m + i);
                      setAnnual(false);
                    }}
                  >
                    {name}
                    <MiniMonth year={year} month={i} events={events} today={today} />
                  </button>
                ))}
              </div>
              <div className="cal-key">
                <span>
                  <i />
                  Public holiday
                </span>
                <span>
                  <i className="moon" />
                  Full moon Poya
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="cal-grid">
                {weekdays.map((w) => (
                  <strong key={w}>{w}</strong>
                ))}
                {Array.from({ length: offset }, (_, i) => (
                  <span key={-i - 1} />
                ))}
                {Array.from({ length: days }, (_, i) => {
                  const day = i + 1,
                    items = list.filter((e) => e.day === day),
                    now = current && day === dd;
                  const weekend = (offset + i) % 7 >= 5;
                  const date = [year, m + 1, day].map((n) => String(n).padStart(2, "0")).join("-");
                  const toTake = found?.leave === date;
                  const long =
                    !toTake &&
                    [...breaks, ...(found ? [found] : [])].some(
                      (w) => w.start <= date && date <= w.end,
                    );
                  return (
                    <button
                      key={day}
                      disabled={!items.length}
                      className={
                        (items.length ? "cal-event" : weekend ? "cal-weekend" : "") +
                        (long ? " cal-long" : "") +
                        (toTake ? " cal-leave" : "")
                      }
                      aria-current={now ? "date" : undefined}
                      aria-pressed={items.length ? selected === day : undefined}
                      aria-label={[
                        day + " " + months[m],
                        ...items.map((e) =>
                          e.mercantile ? e.name + ", mercantile holiday" : e.name,
                        ),
                        weekend ? "Bank holiday" : "",
                        long ? "Long weekend" : "",
                        toTake ? "Day of leave" : "",
                      ].join(" ")}
                      onClick={() => select(selected === day ? 0 : day)}
                    >
                      <b>{day}</b>
                      {items.map((e) => (
                        <i key={e.name} className={e.poya ? "moon" : ""} />
                      ))}
                      {items.some((e) => e.mercantile) && <i className="mercantile" />}
                      {items.map((e) => (
                        <span key={e.name} className="cal-name">
                          {shortName(e.name)}
                        </span>
                      ))}
                    </button>
                  );
                })}
              </div>
              <div className="cal-key">
                <span>
                  <i />
                  Public holiday
                </span>
                <span>
                  <i className="moon" />
                  Full moon Poya
                </span>
                <span>
                  <i className="mercantile" />
                  Mercantile
                </span>
                <span>
                  <i className="long" />
                  Long weekend
                </span>
                {found?.leave && periodOf(found.leave) === period && (
                  <span>
                    <i className="leave" />
                    Day of leave
                  </span>
                )}
              </div>
            </>
          )}
        </section>
        <div className="cal-side">
          <aside aria-live="polite">
            <h2>
              {annual ? year : months[m]} {mercantileOnly ? "mercantile holidays" : "holidays"}{" "}
              <span>{list.length}</span>
            </h2>
            {!list.length && <p>No mercantile holidays this month.</p>}
            {list.map((e) => (
              <button
                className="cal-row"
                key={e.name}
                aria-pressed={!annual && selected === e.day}
                onClick={() => {
                  go(period - m + e.month - 1);
                  setAnnual(false);
                  select(!annual && selected === e.day ? 0 : e.day);
                }}
              >
                <span>
                  <small>
                    {annual ? months[e.month - 1].slice(0, 3) : weekdays[(offset + e.day - 1) % 7]}
                  </small>
                  {e.day}
                </span>
                <span>
                  {e.name}
                  <small>Public · Bank{e.mercantile ? " · Mercantile" : ""}</small>
                </span>
              </button>
            ))}
          </aside>
          {later.length > 0 && (
            <section className="cal-later" aria-labelledby="later-long-weekends">
              <h2 id="later-long-weekends">More long weekends</h2>
              <ul>
                {later.map((w) => (
                  <li key={w.start}>
                    <button type="button" onClick={() => show(w)}>
                      {rangeLabel(w, true)}
                      <small>
                        {w.days} days · {w.names.join(", ")}
                      </small>
                      {w.mercantile !== "all" && <small>{whoIsOff(w)}</small>}
                    </button>
                    <Link href={planLink(w, today)} aria-label={"Plan a trip for " + rangeLabel(w)}>
                      Plan
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
      {leave.length > 0 && (
        <section className="cal-leave-breaks" aria-labelledby="leave-breaks">
          <h2 id="leave-breaks">Take one day off, get a longer break</h2>
          <ul>
            {(allLeave ? leave : leave.slice(0, 3)).map((w) => (
              <li key={breakKey(w)}>
                <h3>
                  Take {leaveLabel(w.leave!)} off<span>{w.days} days</span>
                </h3>
                <strong>{rangeLabel(w)}</strong>
                <p>{w.names.map(shortName).join(", ")}</p>
                <p>{whoIsOff(w)}</p>
                <div>
                  <button
                    type="button"
                    aria-label={"Show " + rangeLabel(w) + " on the calendar"}
                    onClick={() => show(w)}
                  >
                    Show on calendar
                  </button>
                  <Link href={planLink(w, today)} aria-label={"Plan a trip for " + rangeLabel(w)}>
                    Plan
                  </Link>
                </div>
              </li>
            ))}
          </ul>
          {leave.length > 3 && !allLeave && (
            <button type="button" onClick={() => setAllLeave(true)}>
              Show all {leave.length} breaks
            </button>
          )}
        </section>
      )}
      {chosen && (
        <WeekendOffers
          weekends={found?.leave ? [next, ...later, found] : [next, ...later]}
          chosen={chosen}
          choose={pick}
          today={today}
        />
      )}
      <p className="cal-note">
        All Saturdays and Sundays are bank holidays. Dates may change. Check the{" "}
        <a href={sources[year]} target="_blank" rel="noreferrer">
          Central Bank of Sri Lanka’s {year} calendar ↗
        </a>{" "}
        before booking.
      </p>
    </main>
  );
}
