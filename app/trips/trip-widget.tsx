"use client";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { tripHolidays, weekdayOf } from "./day-notes";
import { display, shift, type Trip } from "./model";
import TripCalendar from "./trip-calendar";
import "./trip-widget.css";

/** How far from the bottom right corner it was left. Kept until the page is closed. */
const spot = { right: 20, bottom: 20 };
const edge = 8;
/** Its height when minimised. */
const small = 54;
const between = (n: number, least: number, most: number) => Math.max(least, Math.min(n, most));

/** Puts the widget where it was left, but always on screen and above the phone menu. */
function place(box: HTMLElement) {
  const menu = document.querySelector<HTMLElement>(".site-tabs");
  const floor = menu && getComputedStyle(menu).position === "fixed" ? menu.offsetHeight : 0;
  const width = document.documentElement.clientWidth,
    height = window.innerHeight;
  box.style.maxHeight = height - floor - edge * 2 + "px";
  const right = between(spot.right, edge, width - box.offsetWidth - edge);
  const bottom = between(spot.bottom, floor + edge, height - box.offsetHeight - edge);
  box.style.right = right + "px";
  box.style.bottom = bottom + "px";
  return { right, bottom };
}

/** The last day whose heading has come into the upper part of the screen. */
function dayInView() {
  const height = window.innerHeight;
  const left = document.documentElement.scrollHeight - height - window.scrollY;
  // The last days cannot reach the top, so near the end of the page the line comes down to them.
  const line = Math.max(height * 0.25, height * 0.8 - left);
  let seen = 0;
  for (const day of document.querySelectorAll<HTMLElement>("[data-trip-day]"))
    if (day.getBoundingClientRect().top <= line) seen = Number(day.dataset.tripDay);
  return seen;
}

/** Keeps the trip's dates on screen while its plans scroll by. */
export default function TripWidget({
  trip,
  today,
  selected,
  select,
  changeDates,
}: {
  trip: Trip;
  today: string;
  /** -1 while every day shows. */
  selected: number;
  select: (day: number) => void;
  changeDates?: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  // Whether it was moved since it was opened. If not, it goes back to where it was.
  const moved = useRef(false);
  // Set while the page moves to a day that was picked, which stays marked when it gets there.
  const going = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(0);
  const day = Math.min(selected === -1 ? seen : selected, trip.days - 1);
  const date = shift(trip.start, day);

  useLayoutEffect(() => {
    const el = box.current!;
    const fit = () => void place(el);
    fit();
    // Months differ in height, and phones turn.
    const size = new ResizeObserver(fit);
    size.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      size.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [open]);
  useEffect(() => {
    if (selected !== -1) return;
    let frame = 0;
    const look = () => {
      if (going.current) return arrive(200);
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        setSeen(dayInView());
      });
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", look);
    };
  }, [selected, trip.id]);

  /** Counts as there once the page has been still for a moment. */
  function arrive(wait: number) {
    clearTimeout(going.current);
    going.current = setTimeout(() => (going.current = undefined), wait);
  }
  /** The button that was pressed is gone, so focus goes to the one that undoes it. */
  function show(next: boolean) {
    const { top, height } = box.current!.getBoundingClientRect();
    // Left near the top, it also shrinks towards the top.
    if (!next && moved.current && top + height / 2 < window.innerHeight / 2)
      spot.bottom = window.innerHeight - top - small;
    moved.current = false;
    setOpen(next);
    requestAnimationFrame(() =>
      box.current?.querySelector<HTMLElement>("[data-toggle]")?.focus({ preventScroll: true }),
    );
  }
  function go(to: number) {
    // While every day shows, it is enough to go there.
    if (selected === -1) {
      setSeen(to);
      arrive(600);
    } else select(to);
    if (window.matchMedia("(max-width: 900px)").matches) show(false);
    requestAnimationFrame(() =>
      document.querySelector(`[data-trip-day="${to}"]`)?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      }),
    );
  }
  function drag(e: PointerEvent) {
    const el = box.current!;
    const on = e.target as HTMLElement;
    // Opened, it is held by its top row. The buttons there keep their own jobs.
    if (e.button || (open && !on.closest("[data-grip]") && on.closest("button"))) return;
    if (open && !on.closest(".trip-calendar-top")) return;
    const from = place(el);
    function move(to: globalThis.PointerEvent) {
      const x = to.clientX - e.clientX,
        y = to.clientY - e.clientY;
      if (!dragged.current && Math.hypot(x, y) < 6) return;
      dragged.current = moved.current = true;
      Object.assign(spot, { right: from.right - x, bottom: from.bottom - y });
      Object.assign(spot, place(el));
    }
    function stop() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      // The click that ends a drag comes right after this.
      setTimeout(() => (dragged.current = false));
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }
  const holidays = tripHolidays(trip, day);
  return (
    <div
      ref={box}
      className="trip-widget"
      data-open={open}
      onPointerDown={drag}
      onClickCapture={(e) => {
        if (!dragged.current) return;
        e.preventDefault();
        e.stopPropagation();
      }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") show(false);
      }}
    >
      {open ? (
        <TripCalendar
          trip={trip}
          today={today}
          selected={day}
          pick={go}
          changeDates={changeDates}
          before={
            <button
              type="button"
              data-grip
              aria-label="Move the calendar. Drag it, or use the arrow keys."
              title="Drag to move"
              onKeyDown={(e) => {
                const step = { ArrowLeft: [24, 0], ArrowRight: [-24, 0], ArrowUp: [0, 24] }[e.key];
                const [right, bottom] = step ?? (e.key === "ArrowDown" ? [0, -24] : []);
                if (right === undefined) return;
                e.preventDefault();
                moved.current = true;
                const now = place(box.current!);
                Object.assign(spot, { right: now.right + right, bottom: now.bottom + bottom! });
                Object.assign(spot, place(box.current!));
              }}
            >
              <svg
                aria-hidden="true"
                width="12"
                height="18"
                viewBox="0 0 12 18"
                fill="currentColor"
              >
                {[3, 9, 15].flatMap((y) =>
                  [3, 9].map((x) => <circle key={x + "-" + y} cx={x} cy={y} r="1.6" />),
                )}
              </svg>
            </button>
          }
          after={
            <button
              type="button"
              data-toggle
              aria-label="Minimise the calendar"
              title="Minimise"
              onClick={() => show(false)}
            >
              –
            </button>
          }
        />
      ) : (
        <button
          type="button"
          data-toggle
          className="trip-widget-icon"
          title="Trip calendar"
          aria-expanded={false}
          aria-label={[
            "Trip calendar",
            "Day " + (day + 1),
            weekdayOf(date) + " " + display(date),
            ...holidays.map((h) => h.name),
          ].join(", ")}
          onClick={() => show(true)}
        >
          <svg
            aria-hidden="true"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d="M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2M7 3v4M17 3v4M3 10h18" />
          </svg>
        </button>
      )}
    </div>
  );
}
