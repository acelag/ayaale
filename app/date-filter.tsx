"use client";
import type { RefObject } from "react";
import DatePicker from "./calendar/date-picker";
import { Icon } from "./card";
import { datesLabel, datesValue, longest, thisWeekend, weekend, type Dates } from "./offer-dates";
import { shift } from "./trips/model";

/** Chooses the days an offer has to be valid for. */
export default function DateFilter({
  box,
  value,
  dates,
  guests,
  today,
  change,
  changeGuests,
  close,
}: {
  box: RefObject<HTMLDetailsElement | null>;
  /** As kept in the address: empty, "weekend" or two dates. */
  value: string;
  dates: Dates | null;
  /** How many people are going, or 0. */
  guests: number;
  today: string;
  change: (value: string) => void;
  changeGuests: (guests: number) => void;
  close: () => void;
}) {
  const people = guests && guests + (guests === 1 ? " guest" : " guests");
  const when = dates && (value === weekend ? "This weekend" : datesLabel(dates));
  const label = [when, people].filter(Boolean).join(" · ") || "Dates and guests";
  const quick = [
    { value: "", label: "Any dates", note: "" },
    { value: weekend, label: "This weekend", note: datesLabel(thisWeekend(today)) },
  ];
  return (
    <details
      className="date-filter"
      ref={box}
      data-chosen={!!dates || !!guests || undefined}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
      onBlur={(e) => {
        const next = e.relatedTarget;
        // The calendar opens in its own window, on top of this list.
        if (next && !e.currentTarget.contains(next) && !next.closest("dialog"))
          e.currentTarget.open = false;
      }}
    >
      <summary aria-label={when || people ? "Dates and guests: " + label : label}>
        <Icon kind="calendar" />
        <span className="date-label">{label}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </summary>
      <div className="date-panel">
        <div className="date-quick" role="group" aria-label="Dates">
          {quick.map((q) => {
            const on = dates ? value === q.value : !q.value;
            return (
              <button
                key={q.label}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  change(q.value);
                  close();
                }}
              >
                {q.label}
                <span>{q.note}</span>
              </button>
            );
          })}
        </div>
        <div className="date-own">
          <div>
            <span aria-hidden="true">First day</span>
            <DatePicker
              label="First day"
              placeholder="Choose"
              value={dates?.from ?? ""}
              min={today}
              max={shift(today, 365)}
              onChange={(from) => change(datesValue(from, dates?.to ?? ""))}
            />
          </div>
          <div>
            <span aria-hidden="true">Last day</span>
            <DatePicker
              label="Last day"
              placeholder="Choose"
              required
              disabled={!dates}
              value={dates?.to ?? ""}
              min={dates?.from}
              max={dates ? shift(dates.from, longest) : undefined}
              onChange={(to) => dates && change(datesValue(dates.from, to))}
            />
          </div>
        </div>
        <div className="date-guests">
          <span id="guests-label">Guests</span>
          <div role="group" aria-labelledby="guests-label">
            <button
              type="button"
              aria-label="Fewer guests"
              disabled={!guests}
              onClick={() => changeGuests(guests - 1)}
            >
              −
            </button>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max="500"
              placeholder="Any"
              aria-labelledby="guests-label"
              value={guests || ""}
              onChange={(e) =>
                changeGuests(Math.min(500, Math.max(0, Number(e.target.value) || 0)))
              }
            />
            <button
              type="button"
              aria-label="More guests"
              disabled={guests >= 500}
              onClick={() => changeGuests(guests + 1)}
            >
              +
            </button>
          </div>
        </div>
        <p>Stays are valid for every night. Meals and day outs for at least one day.</p>
        {(dates || guests > 0) && (
          <button type="button" className="date-done" onClick={close}>
            Done
          </button>
        )}
      </div>
    </details>
  );
}
