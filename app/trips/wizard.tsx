import { locate } from "./route-points";
import { useState, useRef, useEffect } from "react";
import { type Trip, display, amount, shift, valid, distance } from "./model";
import { city, search, resolve, interests, parties, transport } from "./sri-lanka";
import { foundation, generateDay } from "./discovery";
import { rankTrip } from "./ai";
import type { StartDates } from "./start-dates";
import "./wizard.css";

function Place({ title, select }: { title: string; select: (id: string) => void }) {
  const [query, set] = useState("");
  const matches = search(query);
  const pick = (id: string) => {
    select(id);
    set("");
  };
  return (
    <div className="full lk-search">
      <label>
        {title}
        <input
          value={query}
          autoComplete="off"
          placeholder="Kandy, මහනුවර, கண்டி…"
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              const c = resolve(query) ?? matches[0];
              if (c) pick(c.id);
            }
          }}
        />
      </label>
      {query && (
        <div className="lk-matches">
          {matches.map((c) => (
            <button key={c.id} type="button" onClick={() => pick(c.id)}>
              {c.name} · {c.si} · {c.ta}
            </button>
          ))}
          {!matches.length && <small>No match in our Sri Lanka catalogue.</small>}
        </div>
      )}
    </div>
  );
}
import { useCatalogue } from "./catalogue-context";
export function NewTrip({
  ready,
  ai,
  create,
  dates,
  closed,
}: {
  ready: boolean;
  ai: boolean;
  create: (trip: Trip) => void;
  /** Dates from a link. The form opens with them as soon as it is ready. */
  dates?: StartDates;
  closed?: () => void;
}) {
  const catalogue = useCatalogue();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState("");
  const [origin, setOrigin] = useState("");
  const [stops, choose] = useState<string[]>([]);
  const [start, date] = useState(
    () => dates?.start ?? new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" }),
  );
  const [days, duration] = useState(dates?.days ?? 3);
  const [prefs, setPrefs] = useState<string[]>([]);
  const [preview, review] = useState<Trip>();
  const [error, warn] = useState("");
  const [busy, work] = useState(false);
  const task = useRef<AbortController | null>(null);
  useEffect(() => {
    if (ready && dates && !dialog.current?.open) dialog.current?.showModal();
  }, [ready, dates]);
  function cancel() {
    task.current?.abort();
    task.current = null;
    work(false);
  }
  function begin() {
    setMode("");
    warn("");
    review(undefined);
    setOrigin("");
    choose([]);
    setPrefs([]);
    dialog.current?.showModal();
  }
  const end = start && days > 0 && days <= 30 ? shift(start, days - 1) : "";
  return (
    <>
      <button disabled={!ready} className="primary" onClick={begin}>
        ＋ New trip
      </button>
      <dialog
        className="wizard"
        ref={dialog}
        onClose={() => {
          cancel();
          closed?.();
        }}
        aria-label="Plan a trip in Sri Lanka"
      >
        <div className="section-top">
          <strong className="lk-label">SRI LANKA</strong>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            ✕
          </button>
        </div>
        {!mode ? (
          <>
            <h2>How would you like to plan?</h2>
            {dates && (
              <p>
                {display(dates.start)}
                {dates.days > 1 && " – " + display(shift(dates.start, dates.days - 1))} ·{" "}
                {dates.days} {dates.days === 1 ? "day" : "days"}
              </p>
            )}
            <button className="lk-option" onClick={() => setMode(ai ? "ai" : "local")}>
              <b>{ai ? "Plan with AI" : "Guided local plan"}</b>
              <small>
                {ai
                  ? "Personalize a route with OpenAI."
                  : "Plan with AI is unavailable. Use curated Sri Lankan suggestions."}
              </small>
            </button>
            <button className="lk-option" onClick={() => setMode("manual")}>
              <b>Plan manually</b>
              <small>Pick your route and build each day yourself.</small>
            </button>
          </>
        ) : (
          <>
            {busy && (
              <p role="status">
                Planning your route… <button onClick={cancel}>Cancel</button>
              </p>
            )}
            <form
              inert={busy}
              style={preview ? { display: "none" } : undefined}
              onSubmit={async (e) => {
                e.preventDefault();
                if (task.current || !origin || !stops.length || stops.length > days) return;
                const data = new FormData(e.currentTarget);
                const guide = {
                  origin,
                  stops,
                  party: String(data.get("party")),
                  mode: String(data.get("mode")),
                  request: String(data.get("request")).trim(),
                  pace: Number(data.get("pace")),
                };
                const t = foundation(
                  guide,
                  start,
                  days,
                  Number(data.get("people")),
                  Number(data.get("budget")),
                  prefs,
                  mode === "manual",
                );
                const stayPlan =
                  mode === "manual" ? foundation(guide, start, days, t.people, t.budget, prefs) : t;
                for (const stay of stayPlan.items.filter((i) => i.type === "Stay")) {
                  const name = String(data.get(stay.area + "-hotel") ?? "").trim();
                  if (!name) continue;
                  const price = data.get(stay.area + "-cost");
                  stay.title = name;
                  stay.booked = true;
                  stay.notes = "Verify check-in and check-out times and map location.";
                  stay.from = String(data.get(stay.area + "-address") ?? "").trim() || stay.from;
                  stay.fromPin = locate(stay.from) ?? city(stay.area!).pin;
                  if (price) {
                    stay.cost = Number(price);
                    stay.confirmed = true;
                  }
                  if (mode === "manual") t.items.push(stay);
                }
                const controller = new AbortController();
                task.current = controller;
                work(true);
                warn("");
                try {
                  const order =
                    mode === "ai"
                      ? await rankTrip(t, null, "", controller.signal, catalogue)
                      : undefined;
                  if (controller.signal.aborted) return;
                  if (mode !== "manual")
                    for (let d = 0; d < days; d++)
                      t.items = generateDay(t, d, "", order, [], true, catalogue);
                  if (!valid(t)) throw Error("Check your dates and preferences.");
                  review(t);
                  dialog.current?.scrollTo(0, 0);
                } catch (e) {
                  if (!controller.signal.aborted)
                    warn(e instanceof Error ? e.message : "Unable to plan.");
                } finally {
                  if (task.current === controller) cancel();
                }
              }}
            >
              <h2 className="full">
                {mode === "manual"
                  ? "Plan manually"
                  : mode === "ai"
                    ? "Plan with AI"
                    : "Guided local plan"}
              </h2>
              <Place
                title={
                  origin ? "Starting in " + city(origin).name + " · Change" : "Starting location"
                }
                select={setOrigin}
              />
              <Place
                title="Add destinations in travel order"
                select={(id) => choose(stops.includes(id) ? stops : [...stops, id])}
              />
              <div className="full options">
                {stops.length ? (
                  stops.map((id, i) => (
                    <button
                      type="button"
                      key={id}
                      aria-pressed="true"
                      onClick={() => choose(stops.filter((s) => s !== id))}
                    >
                      {i + 1} · {city(id).name} ×
                    </button>
                  ))
                ) : (
                  <small>Search in English, Sinhala or Tamil. Select a suggestion to add it.</small>
                )}
              </div>
              <label>
                Start date
                <input type="date" required value={start} onChange={(e) => date(e.target.value)} />
              </label>
              <label>
                Days
                <input
                  type="number"
                  required
                  min="1"
                  max="30"
                  value={days || ""}
                  onChange={(e) => duration(+e.target.value)}
                />
              </label>
              <label>
                End date
                <input
                  type="date"
                  required
                  value={end}
                  min={start}
                  max={start ? shift(start, 29) : undefined}
                  onChange={(e) =>
                    duration(e.target.value && start ? distance(start, e.target.value) + 1 : 0)
                  }
                />
              </label>
              <label>
                Travellers
                <input name="people" type="number" required min="1" max="100" defaultValue="1" />
              </label>
              <label>
                Travel party
                <select name="party">
                  {parties.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Transport
                <select name="mode">
                  {transport.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Budget (LKR)
                <input name="budget" type="number" min="0" placeholder="Optional" />
              </label>
              <label>
                Pace
                <select name="pace" defaultValue="2">
                  <option value="1">Relaxed</option>
                  <option value="2">Balanced</option>
                  <option value="3">Active</option>
                </select>
              </label>
              <fieldset className="full">
                <legend>Interests · optional</legend>
                <div className="options">
                  {interests.map((x) => (
                    <button
                      type="button"
                      key={x}
                      aria-pressed={prefs.includes(x)}
                      onClick={() =>
                        setPrefs(prefs.includes(x) ? prefs.filter((p) => p !== x) : [...prefs, x])
                      }
                    >
                      {x}
                    </button>
                  ))}
                </div>
              </fieldset>
              {days > 1 && stops.length > 0 && (
                <details className="full lk-hotels">
                  <summary>Already booked a hotel?</summary>
                  {stops.map(
                    (id, i) =>
                      Math.ceil((i * days) / stops.length) < days - 1 && (
                        <div key={id}>
                          <label>
                            {city(id).name} · hotel name
                            <input name={id + "-hotel"} placeholder="Optional" />
                          </label>
                          <label>
                            Address or coordinates
                            <input name={id + "-address"} />
                          </label>
                          <label>
                            Total booked cost (LKR)
                            <input type="number" min="0" name={id + "-cost"} />
                          </label>
                        </div>
                      ),
                  )}
                  <small>
                    Applies to your nights in each city. Check the dates, times and pins after
                    saving.
                  </small>
                </details>
              )}
              <label className="full">
                Anything else we should know?
                <textarea
                  name="request"
                  maxLength={600}
                  rows={3}
                  placeholder="Avoid long walks and include temples and hotels with pools."
                />
              </label>
              {mode === "ai" && (
                <small className="full">
                  OpenAI receives your route, party, dates, budget and preferences. Omit private
                  details. Two attempts per 24 hours.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("local");
                      warn("");
                    }}
                  >
                    Use local suggestions
                  </button>
                </small>
              )}
              {error && (
                <p role="alert" className="full warn">
                  {error}
                </p>
              )}
              {stops.length > days && (
                <small className="full">Allow at least one day per destination.</small>
              )}
              <button type="button" onClick={() => setMode("")}>
                ← Back
              </button>
              <button
                className="primary"
                disabled={!origin || !stops.length || days < stops.length}
              >
                Preview trip
              </button>
            </form>
            {preview && (
              <div className="lk-review">
                <h2>{preview.name}</h2>
                <p>
                  From {city(origin).name} · {preview.people} traveller
                  {preview.people === 1 ? "" : "s"} · {preview.guide?.mode}
                </p>
                {preview.budget > 0 && (
                  <p>
                    Budget {amount(preview.budget)}{" "}
                    {preview.items.reduce((n, i) => n + i.cost, 0) > preview.budget && (
                      <b className="warn"> · Above budget</b>
                    )}
                  </p>
                )}
                <strong>Estimated · {amount(preview.items.reduce((a, i) => a + i.cost, 0))}</strong>
                <p>
                  Approximate times and costs. Check local fares, admission, opening hours and hotel
                  availability. No return journey included.
                </p>
                {Array.from({ length: days }, (_, day) => (
                  <section key={day}>
                    <b>
                      Day {day + 1} · {display(shift(start, day))}
                    </b>
                    {preview.items
                      .filter((i) => i.day === day)
                      .sort((a, b) => a.time.localeCompare(b.time))
                      .map((i) => (
                        <p key={i.id}>
                          {i.time} · {i.title} · {amount(i.cost)}
                        </p>
                      ))}
                  </section>
                ))}
                <div className="lk-buttons">
                  <button onClick={() => review(undefined)}>Edit</button>
                  {[true, false].map((draft) => (
                    <button
                      key={String(draft)}
                      className={draft ? "" : "primary"}
                      onClick={() => {
                        dialog.current?.close();
                        create({ ...preview, draft });
                      }}
                    >
                      {draft ? "Save draft" : "Save trip"}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
