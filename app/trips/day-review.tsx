import { useState, useRef } from "react";
import { MoreMenu } from "./more-menu";
import { RoadCheck, useRoadTimes } from "./road-check";
import { schedule } from "./schedule";
import { rankTrip } from "./ai";
import { type Item, type Trip, amount, valid } from "./model";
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
        <button onClick={() => begin("Suggest activities")}>Suggest activities</button>
        <MoreMenu label={"More for day " + (day + 1)}>
          {["Plan this day again", "Adjust with AI"].map((name) => (
            <button key={name} onClick={() => begin(name)}>
              {name}
            </button>
          ))}
        </MoreMenu>
        {(start || finish) && (
          <span className="day-hotel">
            {start && (
              <button onClick={() => edit(start)}>
                {start.until === day ? "Check out" : start === finish ? "Staying" : "Leave"} ·{" "}
                {start.title}
              </button>
            )}
            {finish && finish !== start && (
              <button onClick={() => edit(finish)}>Return · {finish.title}</button>
            )}
          </span>
        )}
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
                    notes: s.visit?.entryNotApplicable
                      ? "Entry fee not applicable."
                      : s.unknownFee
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
                  {s.visit?.entryNotApplicable
                    ? "Entry fee not applicable"
                    : s.unknownFee
                      ? "Entry unknown"
                      : amount(s.fee) + " est."}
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
              Tick any activities to keep. Bookings, meals, journeys, recorded spending, and plans
              you’ve finished or chosen to keep always stay.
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
                : "Suggestions come from Ayaale’s own list of places."}
            </small>
            {error && <p role="alert">{error}</p>}
            <div className="lk-buttons">
              <button disabled={busy} onClick={() => preview(false)}>
                See suggestions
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

export function Overview({ trip }: { trip: Trip }) {
  const total = spent(trip);
  const planned = trip.items.reduce((s, i) => s + i.cost, 0);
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
    </div>
  );
}
