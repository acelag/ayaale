"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import DatePicker from "../calendar/date-picker";
import { money, price, unit, type Hotel } from "../card";
import { track } from "../metrics";
import { useSaved } from "../saved";
import { useCatalogue } from "./catalogue-context";
import { status } from "./discovery";
import { countdown, inOrder, nextTrip, pictureOf, savedFits, toDo } from "./home-model";
import { saveMatch } from "./matches";
import { amount, display, shift, type Trip } from "./model";
import { MoreMenu } from "./more-menu";
import { makeSample, samples } from "./samples";
import { city } from "./sri-lanka";
import "./trip-home.css";

const tripDates = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const datesOf = (t: Trip) =>
  tripDates.formatRange(new Date(t.start), new Date(shift(t.start, t.days - 1)));
const count = (n: number, one: string, many = one + "s") => n + " " + (n === 1 ? one : many);

/** Our photos are small, so they are shown small, where they stay sharp. */
function Picture({ src }: { src?: string }) {
  return (
    <span className="trip-picture">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- Already a small thumbnail.
        <img src={src} alt="" width={160} height={160} loading="lazy" />
      ) : (
        <svg aria-hidden="true" viewBox="0 0 80 80">
          <circle cx="56" cy="24" r="8" />
          <path d="M0 62 24 34l16 18 12-12 28 24v16H0Z" />
        </svg>
      )}
    </span>
  );
}
function Summary({ trip }: { trip: Trip }) {
  const plans = [...trip.items].sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const places = new Set<string>(trip.guide?.stops.map((id) => city(id).name));
  for (const plan of trip.guide ? [] : plans) {
    const place =
      plan.type === "Stay"
        ? plan.from.split(",").at(-1)?.trim()
        : plan.type === "Transport"
          ? plan.to.trim()
          : "";
    if (place && plan.type === "Stay" && [...places].some((name) => place.endsWith(" " + name)))
      continue;
    if (place && !/airport|pier|\([a-z]{3}\)$/i.test(place)) places.add(place);
  }
  if (!places.size)
    for (const plan of plans) {
      const place = (plan.to || plan.from).replace(/\s*\([a-z]{3}\)$/i, "").trim();
      if (place) places.add(place);
    }
  const total = plans.reduce((sum, i) => sum + i.cost, 0);
  const of = (type: string) => plans.filter((i) => i.type === type).length;
  return (
    <>
      <p className="summary-route">
        {[...places].slice(0, 4).join(" → ") ||
          (plans.length ? "Locations to be added" : "Start planning your itinerary")}
        {places.size > 4 && " +" + (places.size - 4)}
      </p>
      <p className="summary-counts">
        <span>{count(trip.people, "traveller")}</span>
        <span>{count(of("Activity"), "activity", "activities")}</span>
        <span>{count(of("Stay"), "stay")}</span>
      </p>
      <div className="summary-cost">
        <span>
          Planned cost <strong>{amount(total)}</strong>
        </span>
        {trip.budget > 0 && (
          <span>
            Budget <strong>{amount(trip.budget)}</strong>
          </span>
        )}
      </div>
      {trip.budget > 0 && (
        <div className="summary-meter">
          <progress
            aria-label="Budget used"
            max={trip.budget}
            value={Math.min(total, trip.budget)}
          />
          {total > trip.budget && <span>{amount(total - trip.budget)} over budget</span>}
        </div>
      )}
    </>
  );
}

export type Actions = {
  open: (t: Trip) => void;
  copy: (t: Trip) => void;
  /** Left out for trips that belong to someone else. */
  rename?: (t: Trip, name: string) => void;
  remove?: (t: Trip) => void;
};
function Menu({ trip, actions }: { trip: Trip; actions: Actions }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(trip.name);
  return (
    <>
      <MoreMenu label={"More for " + trip.name}>
        {actions.rename && (
          <button
            onClick={() => {
              setName(trip.name);
              dialog.current?.showModal();
            }}
          >
            Rename
          </button>
        )}
        <button onClick={() => actions.copy(trip)}>Copy</button>
        {actions.remove && (
          <button className="trip-delete" onClick={() => actions.remove!(trip)}>
            Delete
          </button>
        )}
      </MoreMenu>
      <dialog className="wizard" ref={dialog} aria-label="Rename trip">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            actions.rename?.(trip, name.trim());
            dialog.current?.close();
          }}
        >
          <h2>Rename trip</h2>
          <label>
            Trip name
            <input
              required
              maxLength={100}
              pattern=".*\S.*"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className="trip-choices">
            <button type="button" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button className="primary">Save name</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** The trip that matters now, then the others. */
export function TripCards({
  trips,
  today,
  lead,
  actionsFor,
  role,
  children,
}: {
  trips: Trip[];
  today: string;
  /** Whether to put the next trip first, in a larger card. */
  lead: boolean;
  actionsFor: (t: Trip) => Actions;
  /** What the traveller may do in a trip someone shared with them. */
  role: (t: Trip) => string | undefined;
  /** Goes between the next trip and the others. */
  children?: ReactNode;
}) {
  const next = lead ? nextTrip(trips, today) : undefined;
  const others = inOrder(trips, today).filter((t) => t !== next);
  const label = (t: Trip) => {
    const shared = role(t);
    return status(t) + (shared ? " · Shared with me · " + shared : "");
  };
  return (
    <div className="trip-home">
      {next && (
        <NextTrip trip={next} today={today} label={label(next)} actions={actionsFor(next)} />
      )}
      {children}
      {next && others.length > 0 && <h2>Other trips</h2>}
      {others.length > 0 && (
        <ul className="trip-cards">
          {others.map((t) => {
            const actions = actionsFor(t);
            return (
              <li key={t.id} className="trip-card">
                <div className="trip-card-top">
                  <Picture src={pictureOf(t)} />
                  <div>
                    <h3>
                      {/* Covers the whole card, so all of it opens the trip. */}
                      <button className="trip-open" onClick={() => actions.open(t)}>
                        {t.name}
                      </button>
                    </h3>
                    <p>
                      {datesOf(t)} · {count(t.days, "day")}
                    </p>
                    <span className="lk-label">{label(t)}</span>
                  </div>
                </div>
                <Summary trip={t} />
                <Menu trip={t} actions={actions} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
function NextTrip({
  trip,
  today,
  label,
  actions,
}: {
  trip: Trip;
  today: string;
  label: string;
  actions: Actions;
}) {
  const left = actions.rename ? toDo(trip, today) : [];
  return (
    <section className="trip-next" aria-label="Your next trip">
      <Picture src={pictureOf(trip)} />
      <div className="trip-next-about">
        <strong className="trip-countdown">{countdown(trip, today)}</strong>
        <h2>{trip.name}</h2>
        <p>
          {datesOf(trip)} · {count(trip.days, "day")} · {count(trip.people, "traveller")}
        </p>
        <span className="lk-label">{label}</span>
      </div>
      {actions.rename && (
        <div className="trip-left">
          <strong>{left.length ? "Still to do" : "Looking good"}</strong>
          {left.length ? (
            <ul>
              {left.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <p>There’s nothing left to arrange.</p>
          )}
        </div>
      )}
      <div className="trip-next-actions">
        <button className="primary" onClick={() => actions.open(trip)}>
          Open trip
        </button>
        <Menu trip={trip} actions={actions} />
      </div>
    </section>
  );
}

/** Saved offers that suit a coming trip, ready to add to it. */
export function SavedOffers({
  trips,
  today,
  add,
}: {
  /** Trips that can be changed. */
  trips: Trip[];
  today: string;
  add: (t: Trip) => void;
}) {
  const saved = useSaved();
  const [loaded, setLoaded] = useState<{ offers: Hotel[]; at: number }>();
  const wanted = saved.length > 0 && trips.length > 0;
  useEffect(() => {
    if (!wanted) return;
    const c = new AbortController();
    fetch("/api/offers", { cache: "no-store", signal: c.signal })
      .then((r) => (r.ok ? r.json() : undefined))
      .then((offers) => {
        if (Array.isArray(offers) && !c.signal.aborted) setLoaded({ offers, at: Date.now() });
      })
      .catch(() => {});
    return () => c.abort();
  }, [wanted]);
  if (!wanted || !loaded) return null;
  // The latest saved first. Offers that have ended are no longer in the list.
  const mine = [...saved].reverse().flatMap((id) => loaded.offers.find((h) => h.id === id) ?? []);
  if (!mine.length) return null;
  const fits = savedFits(trips, mine, loaded.at, today).slice(0, 6);
  return (
    <section className="trip-saved">
      <div className="trip-saved-top">
        <h2>{fits.length ? "Saved offers that fit your trips" : "Your saved offers"}</h2>
        <Link href="/?saved=1">See all saved offers</Link>
      </div>
      {!fits.length && (
        <p>
          Nothing you’ve saved matches these trips’ dates and towns yet. It will show here when it
          does.
        </p>
      )}
      <ul className="trip-offers">
        {fits.map(({ trip, day, match }) => {
          const h = match.offer;
          return (
            <li key={h.id}>
              <span
                className="trip-picture"
                style={{ backgroundImage: "url(" + JSON.stringify(h.image) + ")" }}
              />
              <div>
                <small>
                  {trip.name} · {match.stay ? "from " : ""}
                  {display(shift(trip.start, day))}
                </small>
                <strong>
                  <Link href={"/offers/" + h.id}>{h.room}</Link>
                </strong>
                <span>
                  {h.name}, {h.city}
                  {h.sample && " · Sample"}
                </span>
                <span>
                  <b>LKR {money(price(h))}</b> / {unit(h)} · {h.discount}% off
                </span>
              </div>
              <button
                aria-label={"Add " + h.room + " to " + trip.name}
                onClick={() => {
                  track("Trip offer saved", h.id);
                  add(saveMatch(trip, day, match).trip);
                }}
              >
                Add
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type Sample = (typeof samples)[number];
/** In full for someone with no trips. Otherwise kept out of the way until it is asked for. */
export function Samples({
  first,
  taken,
  use,
}: {
  first: boolean;
  /** Names of trips they already have. */
  taken: string[];
  use: (t: Trip) => void;
}) {
  const catalogue = useCatalogue();
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, show] = useState<{ sample: Sample; trip: Trip }>();
  const look = (sample: Sample, start?: string) =>
    show({ sample, trip: makeSample(sample, catalogue, start) });
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" });
  const cards = (
    <ul className="trip-samples">
      {samples.map((s) => (
        <li key={s.name}>
          <button
            onClick={() => {
              look(s);
              dialog.current?.showModal();
            }}
          >
            <Picture src={"/map/" + s.image + ".webp"} />
            <span>
              <strong>{s.name}</strong>
              <span>
                {s.days} days · {s.party} · {s.mode}
              </span>
              <span>About {amount(s.budget)}</span>
              <span className="trip-look">See the plan</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
  const trip = preview?.trip;
  return (
    <section className="trip-ideas">
      {first ? (
        <>
          <h2>Start from an idea</h2>
          <p>Look at a ready-made plan from Colombo, then change anything you like.</p>
          {cards}
        </>
      ) : (
        <details>
          <summary>Need an idea? See sample trips</summary>
          {cards}
        </details>
      )}
      <a
        className="trip-credits"
        href="/licenses/map-photos.html"
        target="_blank"
        rel="noopener noreferrer"
      >
        Photo credits
      </a>
      <dialog className="wizard trip-preview" ref={dialog} aria-label="Sample trip">
        {trip && (
          <>
            <div className="section-top">
              <strong className="lk-label">SAMPLE TRIP</strong>
              <button aria-label="Close" onClick={() => dialog.current?.close()}>
                ✕
              </button>
            </div>
            <div className="trip-card-top">
              <Picture src={"/map/" + preview.sample.image + ".webp"} />
              <div>
                <h2>{trip.name}</h2>
                <p>
                  {count(trip.days, "day")} · {count(trip.people, "traveller")} ·{" "}
                  {preview.sample.mode}
                </p>
                <p>
                  Planned cost {amount(trip.items.reduce((sum, i) => sum + i.cost, 0))} of{" "}
                  {amount(trip.budget)}
                </p>
              </div>
            </div>
            <label>
              Start date
              <DatePicker
                label="Start date"
                required
                min={today}
                value={trip.start}
                onChange={(iso) => iso && look(preview.sample, iso)}
              />
            </label>
            <ol className="trip-days">
              {Array.from({ length: trip.days }, (_, day) => (
                <li key={day}>
                  <strong>
                    Day {day + 1} · {display(shift(trip.start, day))}
                  </strong>
                  <ul>
                    {trip.items
                      .filter((i) => i.day === day)
                      .sort((a, b) => a.time.localeCompare(b.time))
                      .map((i) => (
                        <li key={i.id}>
                          <span>{i.time}</span> {i.title}
                        </li>
                      ))}
                  </ul>
                </li>
              ))}
            </ol>
            <small>
              Times and prices are estimates. Nothing is booked, and you can change everything.
              {taken.includes(trip.name) && " You already have a trip with this name."}
            </small>
            <div className="trip-choices">
              <button type="button" onClick={() => dialog.current?.close()}>
                Not now
              </button>
              <button
                className="primary"
                onClick={() => {
                  dialog.current?.close();
                  track("Trip created");
                  use(trip);
                }}
              >
                Use this trip
              </button>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
