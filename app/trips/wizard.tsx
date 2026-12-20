import {Hotels,addHotels} from "./hotels";
import { useState, useRef } from "react";
import { buildPlan, destinations, nearby, parseRequest, vibes, type Country } from "./discovery";
import { display, shift, type Item, type Trip } from "./model";
import "./wizard.css";

function toggle(list: string[], name: string) {
  return list.includes(name) ? list.filter((x) => x !== name) : [...list, name];
}
export function NewTrip({
  aiEnabled, signedIn,
  ready,
  manual,
  create,
}: {
  aiEnabled: boolean; signedIn: boolean;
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
  const [preview, review] = useState<Trip>();
  const [busy, working] = useState(false);
  const pending = useRef<AbortController | null>(null);
  function reset() {
    pending.current?.abort();
    pending.current = null;
    working(false);
    review(undefined);
    warn("");
  }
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
      <dialog className="wizard" ref={dialog} onClose={reset} aria-labelledby={preview?"review-title":"wizard-title"}>
        {busy && <div role="status" className="section-top">Planning your days… <button onClick={reset}>Cancel</button></div>}
        <form
          inert={busy} key={String(step)} style={preview ? {display:"none"} : undefined}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!step) {
              advance(text);
              return;
            }
            const data = new FormData(e.currentTarget);
            if (pending.current) return;
            const people = Number(data.get("people"));
            const budget = Number(data.get("budget"));
            const pace = Number(data.get("pace"));
            const useAI = data.get("generation") === "ai";
            let order: number[] | undefined;
            warn("");
            if (useAI) {
              const controller = new AbortController();
              pending.current = controller;
              working(true);
              try {
                const response = await fetch("/api/trips/generate", {
                  method: "POST", headers: {"Content-Type":"application/json"},
                  body: JSON.stringify({country,cities,start,days,people,budget,prefs,pace,prompt:text}),
                  signal:controller.signal
                });
                if (!response.ok) {
                  warn(response.status===429 ? "AI request limit reached. Create a local itinerary instead." : "AI unavailable. Your choices are saved here. Try local planning.");
                  return;
                }
                const result = await response.json();
                if (!Array.isArray(result.order)) throw Error();
                order = result.order;
              } catch {
                if (!controller.signal.aborted) warn("Could not generate a plan. Try the local option.");
                return;
              } finally {
                if (pending.current === controller) {
                  pending.current = null;
                  working(false);
                }
              }
              if (controller.signal.aborted) return;
            }
            const trip = buildPlan(
              country,
              cities,
              start,
              days,
              Number(data.get("people")),
              Number(data.get("budget")),
              prefs,
              pace, order,
            );
            addHotels(trip,cities,data);
            review(trip);
            dialog.current?.scrollTo(0,0);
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
                  rows={3} maxLength={600}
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
                Plan in Thailand or Vietnam. Enter a destination,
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
              {error && <p className="full warn" role="alert">{error}</p>}
              {aiEnabled ? <>
                <small className="full">AI sends your description, dates, cities, group size, budget and interests to OpenAI. Keep personal details out of the description. Up to two attempts per 24 hours.</small>
                <label className="full">Planning method
                  <select name="generation" defaultValue="local">
                    <option value="local">Local catalogue</option>
                    <option value="ai">AI personalized route</option>
                  </select>
                </label>
              </> : <small className="full">{signedIn ? "AI is offline. Local planning is available." : "Guest trips use local planning."}</small>}
              <button disabled={busy} type="button" onClick={() => next(false)}>
                ← Back
              </button>
              <button
                className="primary"
                disabled={busy || !ready || !cities.length || cities.length > days}
              >
                Preview itinerary
              </button>
            </>
          )}
        </form>
        {preview && <div className="draft-review">
          <h2 id="review-title">Review your trip</h2>
          <p>{preview.name} · {preview.days} days</p>
          {Array.from({length:preview.days},(_,day)=>
            <section key={day}>
              <strong>Day {day+1} · {display(shift(preview.start,day))}</strong>
              {preview.items.filter(i=>i.day===day).sort((a,b)=>a.time.localeCompare(b.time)).map(i=>
                <p key={i.id}>{i.time} · {i.title}</p>)}
            </section>)}
          <small>Check opening hours, costs and journey times before booking.</small>
          <div className="section-top">
            <button onClick={()=>review(undefined)}>Edit preferences</button>
            <button className="primary" disabled={!ready} onClick={()=>{
              dialog.current?.close(); input(""); create(preview);
            }}>Save trip</button>
          </div>
        </div>}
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
