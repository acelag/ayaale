"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Hotel } from "../card";
import { nightsFrom } from "./additions";
import { useCatalogue } from "./catalogue-context";
import { weekdayOf } from "./day-notes";
import { IdeaPhoto } from "./idea-photo";
import { away, itemFor, journey, ownItem, search, wants, type Want } from "./ideas";
import { display, shift, type Item, type Trip } from "./model";
import { cities, transport } from "./sri-lanka";
import { whereabouts } from "./where";
import "./ideas.css";

const hints = {
  See: "Search beaches, temples, day outs…",
  Eat: "Search restaurants and meals…",
  Stay: "Search hotels, villas, resorts…",
};
const signs = { See: "✧", Eat: "☕", Stay: "⌂", Travel: "↗" };
const own = { See: "a visit", Eat: "a meal", Stay: "a stay" };

/** Adds a plan from its name alone. Prices, notes and the rest can be filled in later. */
export default function QuickAdd({
  trip,
  day: first,
  offers,
  now,
  add,
  details,
  close,
}: {
  trip: Trip;
  day: number;
  offers: Hotel[];
  now: number;
  add: (item: Item) => void;
  /** Opens the full form instead. */
  details: (item: Partial<Item>) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const catalogue = useCatalogue();
  const [day, setDay] = useState(first);
  const [want, setWant] = useState<Want>("See");
  const [query, setQuery] = useState("");
  const [wanted, setNights] = useState(1);
  const near = useMemo(() => whereabouts(trip, day), [trip, day]);
  const [from, setFrom] = useState<string>();
  const [to, setTo] = useState("");
  const [picked, setTime] = useState<string>();
  // After whatever else is planned that day.
  const last = trip.items
    .filter((i) => i.day === day && i.until === day && i.type !== "Stay")
    .map((i) => i.end || i.time)
    .sort()
    .at(-1);
  const time = picked ?? last ?? "09:00";
  const [mode, setMode] = useState(trip.guide?.mode ?? "Car");
  useEffect(() => dialog.current?.showModal(), []);
  const room = nightsFrom(trip, day);
  const nights = Math.max(1, Math.min(wanted, room));
  const travel = want === "Travel";
  const full = want === "Stay" && !room;
  const found = useMemo(
    () =>
      want === "Travel" || full
        ? []
        : search(trip, day, want, query, { near, offers, catalogue, now, nights }),
    [trip, day, want, query, near, offers, catalogue, now, nights, full],
  );
  const title = query.trim();
  function done(item: Item) {
    dialog.current?.close();
    add(item);
  }
  return (
    <dialog
      ref={dialog}
      className="quick-add"
      aria-label="Add to your trip"
      onClose={(e) => e.target === e.currentTarget && close()}
    >
      <div className="section-top">
        <h2>Add to your trip</h2>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
          ✕
        </button>
      </div>
      <div className="quick-wants" role="group" aria-label="What to add">
        {wants.map((w) => (
          <button key={w} type="button" aria-pressed={want === w} onClick={() => setWant(w)}>
            <span aria-hidden>{signs[w]}</span>
            {w}
          </button>
        ))}
      </div>
      <div className="quick-when">
        <label>
          Day
          <select value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {Array.from({ length: trip.days }, (_, d) => (
              <option key={d} value={d}>
                Day {d + 1} · {weekdayOf(shift(trip.start, d))}{" "}
                {display(shift(trip.start, d)).slice(0, -5)}
              </option>
            ))}
          </select>
        </label>
        {want === "Stay" && room > 0 && (
          <label>
            Nights
            <select value={nights} onChange={(e) => setNights(Number(e.target.value))}>
              {Array.from({ length: room }, (_, n) => (
                <option key={n}>{n + 1}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {travel ? (
        <form
          className="quick-travel"
          onSubmit={(e) => {
            e.preventDefault();
            done(journey(trip, day, { from: from ?? near?.name ?? "", to, time, mode }));
          }}
        >
          <label>
            From
            <input
              required
              pattern=".*\S.*"
              list="quick-towns"
              value={from ?? near?.name ?? ""}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            To
            <input
              required
              pattern=".*\S.*"
              list="quick-towns"
              placeholder="e.g. Galle"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <label>
            Leave at
            <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
          <label>
            By
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              {transport.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <datalist id="quick-towns">
            {cities.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
          <button className="primary">Add journey</button>
        </form>
      ) : full ? (
        <p className="quick-note">
          {day === trip.days - 1
            ? "This is the last day of your trip, so there’s no night to book."
            : "You already have somewhere to stay from this night. Choose another day."}
        </p>
      ) : (
        <>
          <input
            type="search"
            className="quick-search"
            aria-label={hints[want]}
            placeholder={hints[want]}
            value={query}
            maxLength={80}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || !title) return;
              e.preventDefault();
              if (!found.length) done(ownItem(trip, day, want, title, near, nights));
            }}
          />
          {title && (
            <button
              type="button"
              className="quick-own"
              onClick={() => done(ownItem(trip, day, want, title, near, nights))}
            >
              ＋ Add “{title}” as {own[want]}
            </button>
          )}
          <div role="status" className="quick-note">
            {found.length
              ? title
                ? found.length + (found.length === 1 ? " match" : " matches")
                : near
                  ? "Near " + near.name
                  : "From all over Sri Lanka"
              : title
                ? "Nothing on Ayaale matches. Add it as your own above."
                : "Nothing on our list " +
                  (near ? "near " + near.name : "yet") +
                  ". Type a name to add your own."}
          </div>
          <ul className="quick-found">
            {found.map((idea) => (
              <li key={idea.key}>
                <button
                  type="button"
                  onClick={() => done(itemFor(trip, idea.addition, day, nights))}
                >
                  <IdeaPhoto src={idea.photo} />
                  <span>
                    <strong>{idea.title}</strong>
                    <small>
                      {idea.about}
                      {idea.offer?.sample && " · Sample"}
                    </small>
                    {idea.km !== undefined && <small>{away(idea.km)}</small>}
                  </span>
                  <b aria-hidden>＋</b>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <button
        type="button"
        className="quick-details"
        onClick={() => {
          dialog.current?.close();
          details({
            day,
            until: want === "Stay" ? Math.min(trip.days - 1, day + nights) : day,
            type: { See: "Activity", Eat: "Food", Stay: "Stay", Travel: "Transport" }[
              want
            ] as Item["type"],
            title: travel ? "" : title,
            ...(want === "Stay" && { time: "14:00", end: "11:00" }),
          });
        }}
      >
        Fill in every detail instead
      </button>
    </dialog>
  );
}
