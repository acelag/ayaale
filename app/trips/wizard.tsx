import {Hotels,addHotels} from "./hotels";
import { useState, useRef } from "react";
import { buildPlan, destinations, nearby, parseRequest, vibes, type Country } from "./discovery";
import { display, shift, type Item, type Trip } from "./model";
import "./wizard.css";

function toggle(list: string[], name: string) {
  return list.includes(name) ? list.filter((x) => x !== name) : [...list, name];
}
export function NewTrip({
  ready,
  manual,
  create,
}: {
  ready: boolean;
  manual: () => void;
  create: (trip: Trip) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, input] = useState("");
  const [country, setCountry] = useState<Country>("Thailand");
  const [cities, choose] = useState<string[]>(destinations.Thailand);
  const [prefs, setPrefs] = useState<string[]>([]);
  const [start, date] = useState(() => new Date().toLocaleDateString("sv-SE"));
  const [days, duration] = useState(7);
  const [step, next] = useState(false);
  const [error, warn] = useState("");
  function advance(value: string) {
    const parsed = parseRequest(value);
    if (!parsed.country) {
      warn("Try Thailand or Vietnam, or choose manual planning for another destination.");
      return;
    }
    setCountry(parsed.country);
    duration(parsed.days || 7);
    choose(
      parsed.cities.length
        ? parsed.cities
        : destinations[parsed.country].slice(0, Math.min(parsed.days || 7, 3)),
    );
    setPrefs(parsed.preferences);
    warn("");
    next(true);
  }
  return (
    <>
      <button
        disabled={!ready}
        className="primary"
        onClick={() => {
          next(false);
          warn("");
          dialog.current?.showModal();
        }}
      >
        ＋ New trip
      </button>
      <dialog className="wizard" ref={dialog} aria-labelledby="wizard-title">
        <form
          key={String(step)}
          onSubmit={(e) => {
            e.preventDefault();
            if (!step) {
              advance(text);
              return;
            }
            const data = new FormData(e.currentTarget);
            const trip = buildPlan(
              country,
              cities,
              start,
              days,
              Number(data.get("people")),
              Number(data.get("budget")),
              prefs,
              Number(data.get("pace")),
            );
            addHotels(trip,cities,data);
            dialog.current?.close();
            input("");
            create(trip);
          }}
        >
          <div className="section-top">
            <h2 id="wizard-title">{step ? "Make it yours" : "Where to next?"}</h2>
            <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
              ✕
            </button>
          </div>
          {!step ? (
            <>
              <label className="full">
                Describe your trip
                <textarea
                  rows={3}
                  value={text}
                  placeholder="Plan me a trip to Thailand 7 days with beaches and food"
                  onChange={(e) => input(e.target.value)}
                />
              </label>
              <div className="full options">
                {["Thailand 7 days", "Vietnam 10 days"].map((x) => (
                  <button
                    key={x}
                    type="button"
                    onClick={() => {
                      input(x);
                      advance(x);
                    }}
                  >
                    {x}
                  </button>
                ))}
              </div>
              <small className="full">
                Preview with local suggestions for Thailand and Vietnam. Enter a destination,
                duration and interests.
              </small>
              {error && (
                <p className="full warn" role="alert">
                  {error}
                </p>
              )}
              <button className="primary full">Customize trip →</button>
              <button
                className="full"
                type="button"
                onClick={() => {
                  dialog.current?.close();
                  manual();
                }}
              >
                Plan manually instead
              </button>
            </>
          ) : (
            <>
              <label>
                Start date
                <input type="date" required value={start} onChange={(e) => date(e.target.value)} />
              </label>
              <label>
                Days (1–14)
                <input
                  type="number"
                  min={1}
                  max={14}
                  required
                  value={days || ""}
                  onChange={(e) => duration(Number(e.target.value))}
                />
              </label>
              {start && days >= 1 && days <= 14 && (
                <small className="full">
                  {display(start)} – {display(shift(start, days - 1))}
                </small>
              )}
              <fieldset className="full">
                <legend>{country} · Select stops in travel order</legend>
                <div className="options">
                  {destinations[country].map((c) => (
                    <button
                      type="button"
                      key={c}
                      aria-pressed={cities.includes(c)}
                      onClick={() => choose(toggle(cities, c))}
                    >
                      {cities.includes(c) && cities.indexOf(c) + 1 + " · "}
                      {c}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="full">
                <legend>Choose your vibe</legend>
                <div className="options">
                  {vibes.map((v) => (
                    <button
                      type="button"
                      key={v}
                      aria-pressed={prefs.includes(v)}
                      onClick={() => setPrefs(toggle(prefs, v))}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label>
                Travellers
                <input name="people" type="number" min="1" required defaultValue="1" />
              </label>
              <label>
                Budget (LKR)
                <input name="budget" type="number" min="0" placeholder="Optional" />
              </label>
              <label className="full">
                Daily pace
                <select name="pace" defaultValue="2">
                  <option value="1">Relaxed · 1 stop</option>
                  <option value="2">Balanced · up to 2 stops</option>
                  <option value="3">Packed · up to 3 stops</option>
                </select>
              </label>
              <Hotels cities={cities} days={days} start={start}/>
              <small className="full">
                Your draft includes activities and transfer reminders. Add bookings and prices
                manually. Confirm timings before travel.
              </small>
              {(!cities.length || cities.length > days) && (
                <p className="full warn">Select at least one stop and allow one day per city.</p>
              )}
              <button type="button" onClick={() => next(false)}>
                ← Back
              </button>
              <button
                className="primary"
                disabled={!ready || !cities.length || cities.length > days}
              >
                Create itinerary
              </button>
            </>
          )}
        </form>
      </dialog>
    </>
  );
}
export function Explore({
  trip,
  plans,
  add,
}: {
  trip: Trip;
  plans: Item[];
  add: (i: Item) => void;
}) {
  const result = nearby(trip, plans);
  if (!result?.choices.length) return null;
  return (
    <details className="explore">
      <summary>Explore nearby · {result.choices.length} ideas</summary>
      <small>
        Approximate straight-line distances from {result.origin}. Check travel times and opening
        hours.
      </small>
      {result.choices.map(({ item, distance, hidden, tag }) => (
        <div key={item.title}>
          <span>
            <strong>{item.title}</strong>
            <small>
              {hidden ? "Hidden gem" : "Popular"} · {tag} · {distance.toFixed(1)} km
            </small>
          </span>
          <button aria-label={"Add " + item.title} onClick={() => add(item)}>
            ＋ Add
          </button>
        </div>
      ))}
    </details>
  );
}
