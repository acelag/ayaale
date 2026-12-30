"use client";
import HotelLogo from "../hotel-logo";
import DatePicker from "../calendar/date-picker";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { quote } from "../offer-terms";
import { track } from "../metrics";
import {
  fitsDay,
  addItem,
  bestDay,
  buildItem,
  clashes,
  colomboDate,
  kindOf,
  nightsFrom,
  openDays,
  outsideOffer,
  replacesSuggestion,
  suggestTime,
  type Addition,
} from "../trips/additions";
import { amount, blank, display, shift, type Trip } from "../trips/model";
import { loadTrips, storeTrip } from "../trips/storage";
import "./add-to-trip.css";

const count = (n: number, word: string) => n + " " + word + (n === 1 ? "" : "s");
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
export default function AddToTrip({
  addition,
  account,
  close,
}: {
  addition: Addition;
  account?: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [today] = useState(() => colomboDate());
  const [trips, setTrips] = useState<Trip[]>();
  const [chosen, choose] = useState("");
  const stay = kindOf(addition) === "Stay";
  const [fresh, setFresh] = useState<Trip>({ ...blank, name: "My Sri Lanka trip", days: 3 });
  const [pickedDay, pickDay] = useState<number>();
  const [pickedNights, pickNights] = useState(1);
  const [pickedTime, pickTime] = useState<string>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [added, setAdded] = useState<{ trip: Trip; day: number }>();
  const [attempt, retry] = useState(0);
  const title = (addition.place ?? addition.offer).name.trim();

  useEffect(() => dialog.current?.showModal(), []);
  useEffect(() => {
    let current = true;
    loadTrips(account).then(
      ({ trips: all, viewOnly }) => {
        if (!current) return;
        const open = all
          .filter((t) => !viewOnly.has(t.id) && shift(t.start, t.days - 1) >= today)
          .sort((a, b) => a.start.localeCompare(b.start));
        setTrips(open);
        // Prefer the first trip that has room for this.
        choose((open.find((t) => openDays(t, addition, today).length) ?? open[0])?.id ?? "");
      },
      (e: Error) => current && setError(e.message),
    );
    return () => {
      current = false;
    };
  }, [account, addition, today, attempt]);
  useEffect(() => {
    if (added) heading.current?.focus();
  }, [added]);

  const existing = trips?.find((t) => t.id === chosen);
  const trip = existing ?? fresh;
  const ready = isDate(trip.start) && trip.days >= 1 && trip.days <= 366 && trip.people >= 1;
  const days = ready ? openDays(trip, addition, today) : [];
  const day =
    pickedDay !== undefined && days.includes(pickedDay) ? pickedDay : bestDay(trip, addition, days);
  const most = stay && day !== undefined ? nightsFrom(trip, day) : 0;
  const nights = Math.min(pickedNights, most);
  const time = pickedTime ?? (day === undefined ? "09:00" : suggestTime(trip, addition, day));
  const invalid = day !== undefined && !!time && !fitsDay(trip, addition, day, time);
  const item =
    invalid || day === undefined || (!stay && !time)
      ? undefined
      : buildItem(trip, addition, { day, nights, time });
  const notes = item
    ? [
        outsideOffer(trip, item, addition.offer),
        replacesSuggestion(trip, item) && "Replaces the planner's suggested hotel on these nights.",
        trip.items.some((i) => i.title === item.title && i.type === item.type) &&
          "This is already in the trip. Adding it again makes a second entry.",
        ...clashes(trip, item),
      ].filter(Boolean)
    : [];
  function change(update: Partial<Trip>) {
    setFresh({ ...fresh, ...update });
    setError("");
  }
  async function submit() {
    if (!item || saving) return;
    setSaving(true);
    setError("");
    try {
      const saved = await storeTrip(account, existing?.id ?? "", (latest) => {
        const target = latest ?? { ...fresh, id: crypto.randomUUID(), name: fresh.name.trim() };
        if (!fitsDay(target, addition, item.day, time))
          throw Error("Check the opening hours for this date.");
        const next = buildItem(target, addition, { day: item.day, nights, time });
        const problem = outsideOffer(target, next, addition.offer);
        if (problem) throw Error(problem);
        return addItem(target, next);
      });
      if (addition.offer) track("Trip offer saved", addition.offer.id);
      if (!existing) track("Trip created");
      setAdded({ trip: saved, day: item.day });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your trip. Please try again.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="trip-add"
      aria-labelledby="trip-add-title"
      onClose={close}
      onCancel={(e) => {
        if (saving) e.preventDefault();
      }}
    >
      <h2 id="trip-add-title" ref={heading} tabIndex={-1}>
        {added ? "Added to your trip" : "Add to trip"}
      </h2>
      <p className="trip-add-name">
        <HotelLogo logo={addition.offer?.logo} />
        {title}
      </p>
      {added ? (
        <>
          <p>
            Day {added.day + 1} of {added.trip.name}, {display(shift(added.trip.start, added.day))}.
            {addition.offer && " Nothing is booked yet."}
          </p>
          {!account && <p>Saved in this browser. Sign in to keep trips across devices.</p>}
          <div className="trip-add-actions">
            <button type="button" onClick={() => dialog.current?.close()}>
              Back to map
            </button>
            <Link href={"/trips#" + new URLSearchParams({ trip: added.trip.id })}>View trip</Link>
          </div>
        </>
      ) : !trips ? (
        <>
          <p role={error ? "alert" : "status"}>{error || "Loading your trips…"}</p>
          <div className="trip-add-actions">
            <button type="button" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            {error && (
              <button
                type="button"
                className="trip-add-save"
                onClick={() => {
                  setError("");
                  retry(attempt + 1);
                }}
              >
                Try again
              </button>
            )}
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {trips.length > 0 && (
            <label className="wide">
              Trip
              <select
                value={chosen}
                onChange={(e) => {
                  choose(e.target.value);
                  pickDay(undefined);
                  pickTime(undefined);
                  setError("");
                }}
              >
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} · {display(t.start)}
                  </option>
                ))}
                <option value="">New trip</option>
              </select>
            </label>
          )}
          {!existing && (
            <>
              <label className="wide">
                Trip name
                <input
                  required
                  pattern=".*\S.*"
                  maxLength={80}
                  value={fresh.name}
                  onChange={(e) => change({ name: e.target.value })}
                />
              </label>
              <label className="wide">
                Start date
                <DatePicker
                  required
                  label="Start date"
                  min={today}
                  value={fresh.start}
                  onChange={(iso) => change({ start: iso })}
                />
              </label>
              <label>
                Days
                <input
                  required
                  type="number"
                  min={stay ? 2 : 1}
                  max={60}
                  value={fresh.days || ""}
                  onChange={(e) => change({ days: Math.trunc(Number(e.target.value)) })}
                />
              </label>
              <label>
                Travellers
                <input
                  required
                  type="number"
                  min={1}
                  max={50}
                  value={fresh.people || ""}
                  onChange={(e) => change({ people: Math.trunc(Number(e.target.value)) })}
                />
              </label>
            </>
          )}
          {day !== undefined && (
            <>
              <label className="when">
                {stay ? "Check-in" : "Day"}
                <select
                  value={day}
                  onChange={(e) => {
                    pickDay(Number(e.target.value));
                    pickTime(undefined);
                  }}
                >
                  {days.map((d) => (
                    <option key={d} value={d}>
                      Day {d + 1} · {display(shift(trip.start, d)).slice(0, -5)}
                    </option>
                  ))}
                </select>
              </label>
              {stay ? (
                <label className="when">
                  Nights
                  <select value={nights} onChange={(e) => pickNights(Number(e.target.value))}>
                    {Array.from({ length: most }, (_, n) => (
                      <option key={n} value={n + 1}>
                        {n + 1}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="when">
                  Start time
                  <input
                    required
                    type="time"
                    value={time}
                    onChange={(e) => pickTime(e.target.value)}
                  />
                </label>
              )}
            </>
          )}
          <div className="wide trip-add-notes" aria-live="polite">
            {invalid && (
              <p className="warn">
                Choose a time within opening hours that allows the full visit and meets last
                admission.
              </p>
            )}
            {ready && !days.length && (
              <p className="warn">
                {stay
                  ? "Every night in this trip already has a hotel, or the trip has no nights left. Choose another trip."
                  : addition.place
                    ? "No remaining day fits this visit. Check opening days and closures."
                    : "This trip has no days left. Choose another trip."}
              </p>
            )}
            {!!item?.cost && (
              <p>
                {amount(item.cost)} ·{" "}
                {stay
                  ? count(quote(addition.offer!, trip.people, nights).rooms, "room") +
                    " for " +
                    count(nights, "night")
                  : (addition.place ? "estimated entry for " : "") +
                    count(trip.people, "traveller")}
              </p>
            )}
            {notes.map((n) => (
              <p className="warn" key={String(n)}>
                {n}
              </p>
            ))}
          </div>
          {error && (
            <p className="wide warn" role="alert">
              {error}
            </p>
          )}
          <div className="wide trip-add-actions">
            <button type="button" disabled={saving} onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button
              type="submit"
              className="trip-add-save"
              disabled={
                saving || (ready && !item) || !!(item && outsideOffer(trip, item, addition.offer))
              }
            >
              {saving ? "Adding…" : existing ? "Add to trip" : "Create trip and add"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
