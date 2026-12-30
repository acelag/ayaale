"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MonthGrid, months } from "./month-grid";
import { holidays } from "./holidays";
import { longWeekends } from "./long-weekends";
import "./date-picker.css";

const breaks = longWeekends(false);
const pad = (n: number) => String(n).padStart(2, "0");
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
  const [time, setTime] = useState(value.slice(11) || (required ? "23:59" : now.slice(11)));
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
  const invalid = stamp < min || (!!max && stamp > max);
  function go(iso: string) {
    showMonth(Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1);
    setDate(iso);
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
          select={(d) => setDate(prefix + pad(d))}
        />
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
        {Number(date.slice(8))} {months[Number(date.slice(5, 7)) - 1]} {date.slice(0, 4)}
        {selected.map((e) => " · " + e.name).join("")}
      </div>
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
      {invalid && timed && min && (
        <small role="alert">Choose an end time on or after {display(min)}.</small>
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
        <button
          className="date-apply"
          type="button"
          disabled={(timed && !time) || invalid || !day}
          onClick={() => save(stamp)}
        >
          Apply
        </button>
      </div>
    </dialog>
  );
}
