import { useState, useRef } from "react";
import { RoadCheck, useRoadTimes } from "./road-check";
import { offlineCopy, schedule } from "./schedule";
import { rankTrip } from "./ai";
import { type Item, type Trip, amount, valid, shift, display } from "./model";
import { city } from "./sri-lanka";
import { visitSlot, generateDay, candidates, spent, changeable, dayCity } from "./discovery";
import { hotelDay } from "./route-points";

import { useCatalogue } from "./catalogue-context";
export function DayReview({
  trip,
  day,
  ai,
  save,
  edit,
}: {
  trip: Trip;
  day: number;
  ai: boolean;
  save: (t: Trip) => void;
  edit: (i: Item) => void;
}) {
  const catalogue = useCatalogue();
  const modal = useRef<HTMLDialogElement>(null);
  const [mode, open] = useState("");
  const [keep, setKeep] = useState<string[]>([]);
  const [prompt, ask] = useState("");
  const [proposal, show] = useState<Trip>();
  const [error, warn] = useState("");
  const [busy, work] = useState(false);
  const task = useRef<AbortController | null>(null);
  const roads = useRoadTimes();
  const [checkingRoads, setCheckingRoads] = useState(false);
  const timing = schedule(
    proposal?.items.filter((i) => i.day === day) ?? [],
    trip.guide?.mode,
    roads,
  );
  const area = dayCity(trip, day);
  if (!area) return null;
  const plans = trip.items.filter((i) => i.day === day);
  const { start, finish } = hotelDay(trip.items, day);
  const options = candidates(trip, day, prompt, trip.items, catalogue);
  function begin(name: string) {
    open(name);
    ask("");
    show(undefined);
    warn("");
    setKeep([]);
    modal.current?.showModal();
  }
  async function preview(useAI: boolean) {
    if (task.current) return;
    if (useAI && !options.length) {
      warn("No unused catalogue places nearby. Add a stop manually or adjust your budget locally.");
      return;
    }
    const controller = new AbortController();
    task.current = controller;
    work(true);
    warn("");
    try {
      const order = useAI
        ? await rankTrip(
            {
              ...trip,
              items: trip.items.map((i) => (keep.includes(i.id) ? { ...i, locked: true } : i)),
            },
            day,
            prompt,
            controller.signal,
            catalogue,
          )
        : undefined;
      if (controller.signal.aborted) return;
      const items = generateDay(trip, day, prompt, order, keep, false, catalogue);
      const reduction = prompt.match(
        /(?:reduce|cut|lower)\s+(?:the\s+)?(?:budget|costs?)\s+(?:by\s+)?(?:LKR\s*)?([0-9][0-9,]*)/i,
      );
      const budget = reduction
        ? trip.budget - Number(reduction[1].replaceAll(",", ""))
        : trip.budget;
      if (reduction && budget <= 0)
        throw Error("Set a trip budget larger than the requested reduction first.");
      if (items === trip.items && budget === trip.budget)
        throw Error("No unused activities fit this day. Try adding a stop manually.");
      const next = { ...trip, items, budget };
      if (!valid(next)) throw Error("Check the proposed dates and amounts.");
      show(next);
    } catch (e) {
      if (!controller.signal.aborted) warn(e instanceof Error ? e.message : "Try again.");
    } finally {
      if (task.current === controller) {
        task.current = null;
        work(false);
      }
    }
  }
  const cost = (t: Trip) => t.items.filter((i) => i.day === day).reduce((a, i) => a + i.cost, 0);
  return (
    <>
      <div className="day-tools">
        {start && (
          <button onClick={() => edit(start)}>
            {start.until === day ? "Check out" : "Leave"} · {start.title}
          </button>
        )}
        {finish && <button onClick={() => edit(finish)}>Return · {finish.title}</button>}
      </div>
      <div className="day-tools">
        {["Suggest activities", "Regenerate day", "Adjust with AI"].map((name) => (
          <button key={name} onClick={() => begin(name)}>
            {name}
          </button>
        ))}
      </div>
      <dialog
        ref={modal}
        className="wizard"
        aria-label={mode || "Day options"}
        onClose={() => {
          task.current?.abort();
          task.current = null;
          work(false);
        }}
      >
        <div className="section-top">
          <b>
            Day {day + 1} · {city(area).name}
          </b>
          <button onClick={() => modal.current?.close()}>Close</button>
        </div>
        <h2>{mode}</h2>
        {mode === "Suggest activities" ? (
          <>
            <small>
              Approximate straight-line distances from your hotel or the city centre. Costs per
              person.
            </small>
            {options.map((s) => (
              <button
                key={s.id}
                className="lk-option"
                onClick={() => {
                  modal.current?.close();
                  edit({
                    id: "",
                    type: "Activity",
                    day,
                    until: day,
                    ...visitSlot(s),
                    title: s.title,
                    area,
                    from: s.title + ", " + city(area).name,
                    fromPin: s.pin,
                    spot: s.id,
                    cost: s.fee * trip.people,
                    notes: s.unknownFee
                      ? "Entry fee unknown. Confirm before visiting."
                      : s.visit?.local !== undefined
                        ? "Based on the local adult rate."
                        : "",
                    booked: false,
                    to: "",
                  });
                }}
              >
                {s.title} ＋
                <small>
                  {s.distance.toFixed(1)} km ·{" "}
                  {s.unknownFee ? "Entry unknown" : amount(s.fee) + " est."}
                </small>
              </button>
            ))}
            {!options.length && <p>No unused suggestions here. Add an activity manually.</p>}
          </>
        ) : proposal ? (
          <div className="lk-review">
            <p>
              Day estimate {amount(cost(trip))} → {amount(cost(proposal))}
            </p>
            {proposal.budget !== trip.budget && (
              <p className="warn">
                This changes the entire trip budget to {amount(proposal.budget)}. Other days stay
                unchanged.
              </p>
            )}
            {proposal.budget > 0 &&
              proposal.items.reduce((a, i) => a + i.cost, 0) > proposal.budget && (
                <p className="warn">Total estimates exceed this budget.</p>
              )}
            {plans
              .filter((i) => !proposal.items.includes(i))
              .map((i) => (
                <p key={i.id}>Remove · {i.title}</p>
              ))}
            <section>
              {proposal.items
                .filter((i) => i.day === day)
                .sort((a, b) => a.time.localeCompare(b.time))
                .map((i) => (
                  <p key={i.id}>
                    {trip.items.includes(i) ? "Keep" : "Add"} · {i.time} · {i.title} ·{" "}
                    {amount(i.cost)}
                  </p>
                ))}
            </section>
            <RoadCheck onBusy={setCheckingRoads} missing={timing.missing} />
            {timing.journeys.map((j, index) => (
              <small key={index}>{j}</small>
            ))}
            {timing.warnings.map((w, index) => (
              <p key={index} className="warn">
                {w}
              </p>
            ))}
            <div className="lk-buttons">
              <button onClick={() => show(undefined)}>Revise</button>
              <button
                className="primary"
                disabled={checkingRoads}
                onClick={() => {
                  save(proposal);
                  modal.current?.close();
                }}
              >
                Apply changes
              </button>
            </div>
          </div>
        ) : (
          <>
            <p>
              Keep these activities. Bookings, meals, transport, recorded spending and locked or
              completed stops are preserved.
            </p>
            {plans
              .filter((i) => i.type === "Activity" && changeable(i))
              .map((i) => (
                <label className="booked" key={i.id}>
                  <input
                    type="checkbox"
                    checked={keep.includes(i.id)}
                    disabled={busy}
                    onChange={() =>
                      setKeep(
                        keep.includes(i.id) ? keep.filter((x) => x !== i.id) : [...keep, i.id],
                      )
                    }
                  />
                  {i.title}
                </label>
              ))}
            <label>
              What should change?
              <textarea
                disabled={busy}
                value={prompt}
                maxLength={500}
                onChange={(e) => ask(e.target.value)}
                placeholder="Make this day more relaxing"
              />
            </label>
            <small>
              {ai
                ? "AI receives your request, route, preferences, timings and costs. Omit personal details."
                : "AI unavailable. Local suggestions use a limited set of preferences."}
            </small>
            {error && <p role="alert">{error}</p>}
            <div className="lk-buttons">
              <button disabled={busy} onClick={() => preview(false)}>
                Preview locally
              </button>
              {ai && (
                <button disabled={busy} className="primary" onClick={() => preview(true)}>
                  {busy ? "Planning…" : "Preview with AI"}
                </button>
              )}
            </div>
          </>
        )}
      </dialog>
    </>
  );
}

export function Overview({
  trip,
  save,
  shared,
}: {
  shared?: boolean;
  trip: Trip;
  save: (t: Trip) => void;
}) {
  const roads = useRoadTimes();
  const total = spent(trip);
  const planned = trip.items.reduce((s, i) => s + i.cost, 0);
  const [message, set] = useState("");
  async function share(download = false) {
    const text = download
      ? offlineCopy(trip, new Date(), roads)
      : [
          trip.name,
          ...Array.from({ length: trip.days }, (_, d) =>
            [
              "Day " + (d + 1) + " · " + display(shift(trip.start, d)),
              ...trip.items
                .filter((i) => i.day === d)
                .sort((a, b) => a.time.localeCompare(b.time))
                .map((i) => i.time + " " + i.title),
            ].join("\n"),
          ),
        ].join("\n\n");
    try {
      if (download) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
        a.download = "ayaale-itinerary.txt";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } else if (
        confirm(
          "Share trip title, dates, times and plan titles, including hotel names? Review titles for private details.",
        )
      ) {
        if (navigator.share) await navigator.share({ text });
        else {
          await navigator.clipboard.writeText(text);
          set("Itinerary copied");
        }
      }
    } catch {
      set("Sharing cancelled or unavailable. You can download a copy.");
    }
  }
  return (
    <div className="lk-overview">
      <div className="lk-money">
        {[
          ["Planned", amount(planned)],
          ["Spent", amount(total)],
          ["Remaining", trip.budget ? amount(trip.budget - total) : "No limit"],
        ].map(([label, value]) => (
          <span key={label}>
            {label}
            <strong>{value}</strong>
          </span>
        ))}
      </div>
      <small>
        Costs and travel times are estimates unless marked confirmed. Remaining uses recorded
        spending.
      </small>
      <div className="lk-buttons">
        {!shared && (
          <button onClick={() => save({ ...trip, draft: !trip.draft })}>
            {trip.draft ? "Finalize trip" : "Save as draft"}
          </button>
        )}
        <button onClick={() => share()}>Share copy</button>
        <button onClick={() => share(true)}>Save offline</button>
        {!!trip.revisions?.length && (
          <select
            aria-label="Restore revision"
            value=""
            onChange={(e) => {
              const r = trip.revisions![Number(e.target.value)];
              if (
                confirm(
                  "Restore the itinerary and budget from " +
                    new Date(r.at).toLocaleString() +
                    "? This replaces current activities and spending.",
                )
              )
                save({ ...trip, items: r.items, budget: r.budget });
            }}
          >
            <option value="" disabled>
              History
            </option>
            {trip.revisions.map((r, k) => (
              <option key={k} value={k}>
                {new Date(r.at).toLocaleString()}
              </option>
            ))}
          </select>
        )}
      </div>
      {message && <small role="status">{message}</small>}
    </div>
  );
}
