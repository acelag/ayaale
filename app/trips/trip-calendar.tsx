"use client";
import { useState, type ReactNode } from "react";
import { months, weekdays } from "../calendar/month-grid";
import { dayCity } from "./discovery";
import { holidaysKnown, holidaysOn, tripHolidays, weekdayOf } from "./day-notes";
import { display, distance, shift, type Trip } from "./model";
import { city } from "./sri-lanka";
import "./trip-calendar.css";

const monthOf = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;

/** The stops in order, each with the days spent there. */
function stops(trip: Trip) {
  const list: { name: string; from: number; to: number }[] = [];
  for (let day = 0; day < trip.days; day++) {
    const id = dayCity(trip, day);
    if (!id) continue;
    const { name } = city(id);
    const last = list.at(-1);
    if (last?.name === name) last.to = day;
    else list.push({ name, from: day, to: day });
  }
  return list;
}

/** The months around a trip, with its days marked. Picking one goes to its plans. */
export default function TripCalendar({
  trip,
  today,
  selected,
  pick,
  changeDates,
  before,
  after,
}: {
  trip: Trip;
  today: string;
  selected: number;
  pick: (day: number) => void;
  changeDates?: () => void;
  /** What stands at either end of the top row. */
  before?: ReactNode;
  after?: ReactNode;
}) {
  const shownDay = shift(trip.start, selected);
  const [view, setView] = useState({ for: shownDay, month: monthOf(shownDay) });
  // A day picked elsewhere brings its month into view.
  if (view.for !== shownDay) setView({ for: shownDay, month: monthOf(shownDay) });
  const year = Math.floor(view.month / 12),
    month = view.month % 12;
  const turn = (by: number) => setView((v) => ({ ...v, month: v.month + by }));
  const first = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const dates = Array.from({ length }, (_, i) => shift(first, i));
  const off = dates.flatMap((date) => holidaysOn(date).map((h) => ({ ...h, date })));
  const places = stops(trip);
  const short = (day: number) => display(shift(trip.start, day)).slice(0, -5);
  return (
    <section className="trip-calendar" aria-label="Trip calendar">
      <div className="trip-calendar-top">
        {before}
        <button type="button" aria-label="Previous month" onClick={() => turn(-1)}>
          ‹
        </button>
        <strong aria-live="polite">
          {months[month]} {year}
        </strong>
        <button type="button" aria-label="Next month" onClick={() => turn(1)}>
          ›
        </button>
        {after}
      </div>
      <div className="trip-calendar-grid">
        {weekdays.map((name) => (
          <small key={name}>{name}</small>
        ))}
        {dates.map((date, i) => {
          const day = distance(trip.start, date);
          const inTrip = day >= 0 && day < trip.days;
          // A day spent abroad is not touched by a holiday here.
          const marks = inTrip ? tripHolidays(trip, day) : holidaysOn(date);
          const shared = {
            style: i ? undefined : { gridColumnStart: offset + 1 },
            "data-today": date === today || undefined,
          };
          const number = (
            <span className="trip-calendar-day">
              {i + 1}
              {marks.map((h) => (
                <i key={h.name} className={h.poya ? "moon" : "holiday"} />
              ))}
            </span>
          );
          // Days outside the trip are only there for bearings. Their holidays are listed below.
          if (!inTrip)
            return (
              <div key={date} {...shared} aria-hidden>
                {number}
              </div>
            );
          const plans = trip.items.filter((item) => item.day === day).length;
          const place = dayCity(trip, day);
          const count = plans ? plans + (plans === 1 ? " plan" : " plans") : "No plans yet";
          return (
            <button
              type="button"
              key={date}
              {...shared}
              data-planned={plans > 0}
              aria-pressed={selected === day}
              aria-current={date === today ? "date" : undefined}
              aria-label={[
                "Day " + (day + 1),
                weekdayOf(date) + " " + display(date),
                place && city(place).name,
                count,
                ...marks.map((h) => h.name),
              ]
                .filter(Boolean)
                .join(", ")}
              onClick={() => pick(day)}
            >
              {number}
            </button>
          );
        })}
      </div>
      {places.length > 0 && (
        <p className="trip-calendar-places">
          {places.map((p) => (
            <span key={p.from}>
              <b>{p.name}</b> {short(p.from)}
              {p.to > p.from && " – " + short(p.to)}
            </span>
          ))}
        </p>
      )}
      <div className="trip-calendar-key">
        <span>
          <i className="planned" /> Trip day
        </span>
        <span>
          <i className="open" /> Nothing planned yet
        </span>
        {changeDates && (
          <button type="button" className="trip-calendar-dates" onClick={changeDates}>
            Change dates
          </button>
        )}
      </div>
      {holidaysKnown(year) ? (
        off.length > 0 && (
          <ul aria-label={"Sri Lanka holidays in " + months[month]}>
            <li>Sri Lanka holidays:</li>
            {off.map((h) => (
              <li key={h.date + h.name}>
                <i className={h.poya ? "moon" : "holiday"} />
                <span>
                  {weekdayOf(h.date)} {Number(h.date.slice(8))} · <b>{h.name}</b>
                </span>
              </li>
            ))}
          </ul>
        )
      ) : (
        <p className="trip-calendar-unknown">Sri Lanka holidays for {year} are not listed yet.</p>
      )}
    </section>
  );
}
