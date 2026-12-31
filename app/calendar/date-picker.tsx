"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MonthGrid, months } from "./month-grid";
import { holidays } from "./holidays";
import { longWeekends } from "./long-weekends";
import "./date-picker.css";

const breaks = longWeekends(false);
const pad = (n: number) => String(n).padStart(2, "0");
const steps: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};
/** The day a key leads to, or nothing for other keys. */
function moved(iso: string, key: string) {
  const d = new Date(iso + "T00:00:00Z");
  const weekday = (d.getUTCDay() + 6) % 7;
  if (key in steps) d.setUTCDate(d.getUTCDate() + steps[key]);
  else if (key === "Home") d.setUTCDate(d.getUTCDate() - weekday);
  else if (key === "End") d.setUTCDate(d.getUTCDate() + 6 - weekday);
  else if (key === "PageUp" || key === "PageDown") {
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + (key === "PageUp" ? -1 : 1));
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(day, last));
  } else return;
  return d.toISOString().slice(0, 10);
}
const format = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
function display(iso: string) {
  if (iso.includes("T")) return format.format(new Date(iso + "+05:30"));
  return (
    Number(iso.slice(8)) +
    " " +
    months[Number(iso.slice(5, 7)) - 1].slice(0, 3) +
    " " +
    iso.slice(0, 4)
  );
}

type Props = {
  label: string;
  value?: string;
  defaultValue?: string;
  onChange?: (iso: string) => void;
  name?: string;
  required?: boolean;
  min?: string;
  max?: string;
  timed?: boolean;
  placeholder?: string;
  disabled?: boolean;
};

// Keep the browser's form validation and FormData values in ISO format.
export default function DatePicker(props: Props) {
  const { label, name, required, min, max, timed, placeholder, disabled } = props;
  const [internal, setInternal] = useState(props.defaultValue ?? "");
  const value = props.value ?? internal;
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const text = value
    ? display(value)
    : (placeholder ?? (timed ? "Choose date and time" : "Choose date"));
  return (
    <>
      <button
        type="button"
        ref={trigger}
        className="date-picker-trigger"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={label + " " + text}
        onClick={() => setOpen(true)}
      >
        {text}
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        >
          <path d="M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2M7 3v4M17 3v4M3 10h18" />
        </svg>
      </button>
      <input
        hidden
        type={timed ? "datetime-local" : "date"}
        disabled={disabled}
        name={name}
        required={required}
        min={min || undefined}
        max={max || undefined}
        value={value}
        onChange={() => {}}
        onInvalid={(e) => {
          e.preventDefault();
          // An empty box before this one is asked about first.
          const first = e.currentTarget.form?.querySelector(":invalid:not(fieldset)");
          if (first && first !== e.currentTarget) return;
          if (!document.querySelector("dialog.date-picker[open]")) {
            trigger.current?.focus();
            setOpen(true);
          }
        }}
      />
      {open &&
        createPortal(
          <PickerDialog
            {...props}
            value={value}
            close={() => setOpen(false)}
            onChange={(iso) => {
              if (props.value === undefined) setInternal(iso);
              props.onChange?.(iso);
            }}
          />,
          document.body,
        )}
    </>
  );
}

function PickerDialog({
  label,
  value = "",
  timed,
  required,
  min = "",
  max = "",
  onChange,
  close,
}: Props & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const lower = min.slice(0, 10),
    upper = max.slice(0, 10);
  const [now] = useState(() => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 16));
  const today = now.slice(0, 10);
  const initial = value.slice(0, 10) || today;
  const first = initial < lower ? lower : upper && initial > upper ? upper : initial;
  const [date, setDate] = useState(first);
  const [typed, setTyped] = useState(first);
  const keyed = useRef(false);
  useEffect(() => {
    // After an arrow key, focus follows to the new day, which may be in another month.
    if (!keyed.current) return;
    keyed.current = false;
    dialog.current?.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus();
  }, [date]);
  const [time, setTime] = useState(value.slice(11) || (required ? "23:59" : "00:00"));
  const [monthIndex, showMonth] = useState(
    Number(first.slice(0, 4)) * 12 + Number(first.slice(5, 7)) - 1,
  );
  const year = Math.floor(monthIndex / 12),
    month = monthIndex % 12;
  const supported = year === 2026 || year === 2027;
  const events = supported ? holidays(year).filter((e) => e.month === month + 1) : [];
  const prefix = year + "-" + pad(month + 1) + "-";
  const day = date.startsWith(prefix) ? Number(date.slice(8)) : 0;
  const selected = events.filter((e) => e.day === day);
  const stamp = timed ? date + "T" + time : date;
  const early = stamp < min,
    late = !!max && stamp > max;
  const ready = !early && !late && !!day && typed === date && (!timed || !!time);
  function go(iso: string) {
    showMonth(Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1);
    setDate(iso);
    setTyped(iso);
  }
  function save(iso: string) {
    dialog.current?.close();
    onChange?.(iso);
  }
  return (
    <dialog
      className="date-picker"
      aria-label={label}
      ref={dialog}
      onClose={(e) => {
        e.stopPropagation();
        close();
      }}
      onCancel={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="date-row">
        <strong>{label}</strong>
        <button
          type="button"
          onClick={() => go(today)}
          disabled={today < lower || (!!upper && today > upper)}
        >
          Today
        </button>
      </div>
      <div className="date-row">
        <button
          type="button"
          aria-label="Previous month"
          disabled={!!lower && prefix.slice(0, 7) <= lower.slice(0, 7)}
          onClick={() => showMonth(monthIndex - 1)}
        >
          ‹
        </button>
        <strong aria-live="polite">
          {months[month]} {year}
        </strong>
        <button
          type="button"
          aria-label="Next month"
          disabled={!!upper && prefix.slice(0, 7) >= upper.slice(0, 7)}
          onClick={() => showMonth(monthIndex + 1)}
        >
          ›
        </button>
      </div>
      {monthIndex > 0 && (
        <div
          onKeyDown={(e) => {
            const from = (e.target as HTMLElement).dataset.date;
            const next = from && moved(from, e.key);
            if (!next) return;
            e.preventDefault();
            const to = next < lower ? lower : upper && next > upper ? upper : next;
            if (to === date) return;
            keyed.current = true;
            go(to);
          }}
        >
          <MonthGrid
            picker
            year={year}
            month={month}
            today={today}
            list={events}
            breaks={breaks}
            minimum={lower}
            maximum={upper}
            selected={day}
            select={(d) => go(prefix + pad(d))}
          />
        </div>
      )}
      {supported ? (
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
        </div>
      ) : (
        <small>Holiday data unavailable for {year}.</small>
      )}
      <div className="date-summary" aria-live="polite">
        {typed !== date
          ? "Finish typing the date"
          : day
            ? `${day} ${months[month]} ${year}` + selected.map((e) => " · " + e.name).join("")
            : `Choose a day in ${months[month]} ${year}`}
      </div>
      <label className="date-row date-typed">
        Or type the date
        <input
          type="date"
          value={typed === date && !day ? "" : typed}
          onChange={(e) => {
            const iso = e.target.value;
            // While the year is being typed it passes through values such as 0002.
            if (/^20\d\d-/.test(iso)) go(iso);
            else setTyped(iso);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (ready) save(stamp);
          }}
        />
      </label>
      {timed && (
        <label className="date-row">
          Sri Lanka time
          <input
            type="time"

            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </label>
      )}
      {!!day && (early || late) && (
        <small role="alert">
          Choose {timed ? "a time" : "a date"} on or {early ? "after" : "before"}{" "}
          {display(early ? min : max)}.
        </small>
      )}
      <div className="date-row">
        {!required && value && (
          <button type="button" onClick={() => save("")}>
            Clear
          </button>
        )}
        <button type="button" className="ml-auto" onClick={() => dialog.current?.close()}>
          Cancel
        </button>
        <button className="date-apply" type="button" disabled={!ready} onClick={() => save(stamp)}>
          Apply
        </button>
      </div>
    </dialog>
  );
}
