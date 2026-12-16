"use client";
import { PageView, track } from "../metrics";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import {
  type Trip,
  type Item,
  sample,
  blank,
  empty,
  shift,
  display,
  distance,
  amount,
  categories,
  valid,
} from "./model";
import "./trips.css";
const key = "ayaale.trips.v1";
const icons = { Flight: "✈", Stay: "⌂", Activity: "✧", Food: "☕", Transport: "↗", Other: "•" };
const airports = [
  "Colombo (CMB)",
  "Ho Chi Minh City (SGN)",
  "Da Nang (DAD)",
  "Hanoi (HAN)",
  "Kuala Lumpur (KUL)",
  "Bangkok (BKK)",
  "Singapore (SIN)",
  "Dubai (DXB)",
];
export default function Planner({ preview, account }: { preview: boolean; account?: string }) {
  const revision = useRef<string | null>(null);
  const pending = useRef(Promise.resolve());
  const [ready, setReady] = useState(!account);
  const [saving, setSaving] = useState(false);
  const [guest, setGuest] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selected, select] = useState("");
  const [notice, setNotice] = useState("Loading trips…");
  const [draft, setDraft] = useState<Trip>(blank);
  const [item, setItem] = useState<Item>(empty);
  const [mode, setMode] = useState<"trip" | "item">("trip");
  const modal = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState("All");
  const current = trips.find((t) => t.id === selected) ?? trips[0];
  useEffect(() => {
    if (account) {
      const c = new AbortController();
      void fetch("/api/trips", { cache: "no-store", signal: c.signal })
        .then(async (res) => {
          if (!res.ok) throw Error();
          const data = await res.json();
          if (c.signal.aborted) return;
          const list: Trip[] = data === null ? [sample] : data.plans;
          if (!Array.isArray(list) || !list.every(valid)) throw Error();
          revision.current = data?.revision ?? null;
          setTrips(list);
          select(list[0]?.id ?? "");
          setReady(true);
          setNotice("");
          try {
            setGuest(!!localStorage.getItem(key));
          } catch {}
        })
        .catch(() => {
          if (!c.signal.aborted) setNotice("Could not load your account trips. Refresh to retry.");
        });
      return () => c.abort();
    }
    function load() {
      try {
        const saved = localStorage.getItem(key);
        const list: Trip[] = saved ? JSON.parse(saved) : [sample];
        if (!Array.isArray(list) || !list.every(valid)) throw Error();
        setTrips(list);
        select(list[0]?.id ?? "");
        setNotice("");
      } catch {
        setNotice("Could not read saved trips. Check your browser storage before saving.");
      }
    }
    const frame = requestAnimationFrame(load);
    function sync(event: StorageEvent) {
      if (event.key === key) load();
    }
    window.addEventListener("storage", sync);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", sync);
    };
  }, [account]);
  useEffect(() => {
    if (!saving) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving]);
  function save(list: Trip[]) {
    if (!ready) return;
    setTrips(list);
    select(list[0]?.id ?? "");
    try {
      if (account) {
        setSaving(true);
        setNotice("Saving…");
        const task = pending.current
          .then(async () => {
            const res = await fetch("/api/trips", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ account, plans: list, revision: revision.current }),
            });
            if (!res.ok) throw Error();
            revision.current = (await res.json()).revision;
            if (pending.current === task) setNotice("");
          })
          .catch(() => {
            if (pending.current === task)
              setNotice(
                "Changes were not saved. Download a backup before refreshing or signing in again.",
              );
          })
          .finally(() => {
            if (pending.current === task) setSaving(false);
          });
        pending.current = task;
        return;
      }
      localStorage.setItem(key, JSON.stringify(list));
      setNotice("");
    } catch {
      setNotice("Storage unavailable. Download a backup before closing this page.");
    }
  }
  function update(t: Trip) {
    save([t, ...trips.filter((x) => x.id !== t.id)]);
  }
  function tripForm(t: Trip) {
    setDraft(t);
    setMode("trip");
    modal.current?.showModal();
  }
  function itemForm(i: Item) {
    setItem(i);
    setMode("item");
    modal.current?.showModal();
  }
  function changeItem(p: Partial<Item>) {
    setItem({ ...item, ...p });
  }
  function remove() {
    if (!confirm(mode === "trip" ? "Delete this trip and all its plans?" : "Remove this item?"))
      return;
    if (mode === "trip") save(trips.filter((x) => x.id !== draft.id));
    else update({ ...current, items: current.items.filter((x) => x.id !== item.id) });
    modal.current?.close();
  }
  function backup() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(trips, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "ayaale-trips.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const total = current?.items.reduce((n, i) => n + i.cost, 0) ?? 0;
  const flights = current?.items.filter((i) => i.type === "Flight") ?? [];
  const dates = Array.from({ length: current?.days ?? 0 }, (_, i) => shift(current.start, i));
  const flight = item.type === "Flight";
  const last = Math.max(1, ...draft.items.map((i) => i.until + 1));
  const endDate =
    draft.start && draft.days > 0 && draft.days <= 366 ? shift(draft.start, draft.days - 1) : "";
  const invalidTime = item.until === item.day && !!item.end && item.end <= item.time && !flight;
  return (
    <div className="trips">
      <header>
        <nav className="flex-wrap max-sm:h-auto max-sm:py-3">
          <Link className="wordmark" href="/">
            ayaale.
          </Link>
          <Link href="/">Offers</Link>
          <Link href="/currency-converter">Currency</Link>
          <strong>My trips</strong>
          {!account && (
            <Link href="/account" className="font-semibold underline">
              Sign in / Register
            </Link>
          )}
          {(preview || account) && (
            <form action="/access" method="post">
              <button name="action" value="logout">
                Sign out
              </button>
            </form>
          )}
        </nav>
      </header>
      <main>
        <PageView page="Trips" />
        {!account && (
          <div className="my-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d5ded6] bg-white p-5">
            <div>
              <strong>Take your trips with you</strong>
              <p>Sign in with Google or email to save plans across devices.</p>
            </div>
            <Link
              className="rounded-xl bg-[#14624f] px-4 py-3 text-sm font-semibold text-white"
              href="/account"
            >
              Sign in or register
            </Link>
          </div>
        )}
        {account && guest && ready && (
          <button
            className="my-4"
            onClick={() => {
              try {
                const local = JSON.parse(localStorage.getItem(key) || "[]") as Trip[];
                if (!Array.isArray(local) || !local.every(valid)) throw Error();
                if (
                  local.length &&
                  confirm(
                    "Copy " +
                      local.length +
                      " browser trips into this account? Only import your own plans.",
                  )
                ) {
                  save([...local.map((t) => ({ ...t, id: crypto.randomUUID() })), ...trips]);
                  setGuest(false);
                }
              } catch {
                setNotice("Could not read browser trips.");
              }
            }}
          >
            Import guest trips from this browser
          </button>
        )}
        <div className="trip-tools">
          <select
            aria-label="My trips"
            value={current?.id ?? ""}
            onChange={(e) => {
              select(e.target.value);
              setFilter("All");
            }}
          >
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} · {display(t.start)}
              </option>
            ))}
          </select>
          <button
            disabled={!ready}
            className="primary"
            onClick={() => tripForm({ ...blank, start: new Date().toLocaleDateString("sv-SE") })}
          >
            ＋ New trip
          </button>
        </div>
        {notice && <p role="alert">{notice}</p>}
        {!current && !notice && <h1>Where to next?</h1>}
        {current && (
          <>
            <section className="journey">
              <div className="trip-kicker">
                {current.sample ? "Sample itinerary" : "My itinerary"}
              </div>
              <h1>{current.name}</h1>
              <p>
                {display(current.start)} – {display(dates[dates.length - 1])}
              </p>
              <p>
                {current.days} days · {current.days - 1} nights · {current.people}{" "}
                {current.people === 1 ? "traveller" : "travellers"}
              </p>
              <div className="trip-actions">
                <button onClick={() => tripForm(current)}>Edit trip</button>
                <button
                  onClick={() =>
                    tripForm({ ...current, id: "", sample: false, name: current.name + " copy" })
                  }
                >
                  Duplicate
                </button>
                <button
                  onClick={() => {
                    setFilter("All");
                    requestAnimationFrame(() => window.print());
                  }}
                >
                  Print / PDF
                </button>
              </div>
            </section>
            {current.sample && (
              <small className="sample-note">
                Sample times and prices are estimates. Flights are illustrative and have not been
                booked.
              </small>
            )}
            <div className="workspace">
              <section className="itinerary">
                <div className="section-top">
                  <h2>Itinerary</h2>
                  <button className="primary" onClick={() => itemForm(empty)}>
                    ＋ Add plan
                  </button>
                </div>
                <div className="trip-actions types">
                  {["All", "Flight", "Stay", "Activity", "Transport", "Food", "Other"].map((k) => (
                    <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
                      {k}
                    </button>
                  ))}
                </div>
                {filter !== "All" && !current.items.some((i) => i.type === filter) && (
                  <p className="empty">No plans in this category yet.</p>
                )}
                {dates.map((date, day) => {
                  const plans = current.items
                    .filter((i) => i.day === day && (filter === "All" || i.type === filter))
                    .sort((a, b) => a.time.localeCompare(b.time));
                  if (!plans.length && filter !== "All") return null;
                  return (
                    <section className="trip-day" key={day}>
                      <div className="section-top">
                        <h3>
                          Day {day + 1} <span>{display(date)}</span>
                        </h3>
                        <button
                          aria-label={"Add plan to day " + (day + 1)}
                          onClick={() =>
                            itemForm({
                              ...empty,
                              day,
                              until: day,
                              type: filter === "All" ? "Activity" : (filter as Item["type"]),
                            })
                          }
                        >
                          ＋ Add
                        </button>
                      </div>
                      {!plans.length && <p className="empty">No plans yet</p>}
                      {plans.map((i) => (
                        <div className="plan" key={i.id}>
                          <div className="clock">
                            {i.time}
                            <small>{i.end && "– " + i.end}</small>
                          </div>
                          <span className="symbol" aria-hidden>
                            {icons[i.type]}
                          </span>
                          <div className="plan-body">
                            <small>
                              {i.type}
                              {i.booked ? " · Booked" : ""}
                              {i.until > day ? " · Until " + display(dates[i.until]) : ""}
                            </small>
                            <button onClick={() => itemForm(i)}>{i.title}</button>
                            <p>
                              {i.from}
                              {i.to && " → " + i.to}
                            </p>
                            {i.notes && <p>{i.notes}</p>}
                          </div>
                          <div className="plan-cost">
                            {amount(i.cost)}
                            <button onClick={() => itemForm(i)} aria-label={"Edit " + i.title}>
                              Edit
                            </button>
                          </div>
                        </div>
                      ))}
                    </section>
                  );
                })}
              </section>
              <div className="trip-side">
                <section>
                  <div className="section-top">
                    <h2>Budget</h2>
                    <button onClick={() => tripForm(current)}>Edit</button>
                  </div>
                  <small>Planned cost</small>
                  <strong className="sum">{amount(total)}</strong>
                  {current.budget > 0 && (
                    <>
                      <progress max={current.budget} value={Math.min(total, current.budget)} />
                      <p className={total > current.budget ? "warn" : ""}>
                        {amount(Math.abs(current.budget - total))}{" "}
                        {total > current.budget ? "over budget" : "left"} of{" "}
                        {amount(current.budget)}
                      </p>
                    </>
                  )}
                  {categories.map((c) => {
                    const cost = current.items
                      .filter((i) => i.type === c)
                      .reduce((n, i) => n + i.cost, 0);
                    return (
                      cost > 0 && (
                        <div className="cost-line" key={c}>
                          {c}
                          <b>{amount(cost)}</b>
                        </div>
                      )
                    );
                  })}
                  {current.people > 1 && (
                    <div className="cost-line">
                      Per person<b>{amount(total / current.people)}</b>
                    </div>
                  )}
                </section>
                <section>
                  <div className="section-top">
                    <h2>Flights</h2>
                    <button onClick={() => itemForm({ ...empty, type: "Flight", end: "12:00" })}>
                      ＋ Flight
                    </button>
                  </div>
                  {!flights.length && <p>Add departure and arrival details.</p>}
                  {flights
                    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))
                    .map((i) => (
                      <div className="leg" key={i.id}>
                        <small>
                          {display(dates[i.day])} · {i.time} →{" "}
                          {i.until !== i.day && display(dates[i.until])} {i.end}
                        </small>
                        <button onClick={() => itemForm(i)}>
                          {i.from} → {i.to}
                        </button>
                      </div>
                    ))}
                  <small>Times are local to each airport.</small>
                </section>
                <section>
                  <div className="section-top">
                    <h2>Trip notes</h2>
                    <button onClick={() => tripForm(current)}>Edit</button>
                  </div>
                  <p>{current.notes || "Add reminders, bookings and packing notes."}</p>
                </section>
              </div>
            </div>
          </>
        )}
        <div className="local-tools">
          <p>
            {account
              ? "Private account trips · Changes save automatically."
              : "Saved in this browser only. Download a backup to move your trips to another device."}
          </p>
          <div className="trip-actions">
            <button disabled={!trips.length} onClick={backup}>
              Download backup
            </button>
            <button disabled={!ready} onClick={() => picker.current?.click()}>
              Import trips
            </button>
            <button disabled={!ready} onClick={() => tripForm({ ...sample, id: "" })}>
              Vietnam template
            </button>
          </div>
          <input
            hidden
            type="file"
            accept=".json"
            ref={picker}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                const incoming: Trip[] = JSON.parse(await f.text());
                if (!Array.isArray(incoming) || !incoming.length || !incoming.every(valid))
                  throw Error();
                save([...incoming.map((t) => ({ ...t, id: crypto.randomUUID() })), ...trips]);
                setFilter("All");
              } catch {
                alert("Choose a valid Ayaale trips backup.");
              }
            }}
          />
        </div>
      </main>
      <dialog ref={modal} aria-labelledby="edit-title">
        <form
          key={mode}
          onSubmit={(e) => {
            e.preventDefault();
            if (mode === "trip") {
              if (!valid(draft) || !draft.name.trim()) return;
              if (!draft.id) track("Trip created");
              update({ ...draft, id: draft.id || crypto.randomUUID(), name: draft.name.trim() });
            } else {
              if (
                invalidTime ||
                !item.title.trim() ||
                (flight && (!item.from.trim() || !item.to.trim()))
              )
                return;
              update({
                ...current,
                items: [
                  ...current.items.filter((x) => x.id !== item.id),
                  { ...item, id: item.id || crypto.randomUUID() },
                ],
              });
            }
            setFilter("All");
            modal.current?.close();
          }}
        >
          <div className="section-top">
            <h2 id="edit-title">
              {mode === "trip"
                ? draft.id
                  ? "Edit trip"
                  : "New trip"
                : item.id
                  ? "Edit plan"
                  : "Add plan"}
            </h2>
            <button type="button" onClick={() => modal.current?.close()} aria-label="Close">
              ✕
            </button>
          </div>
          {mode === "trip" ? (
            <>
              <label className="full">
                Trip name
                <input
                  required
                  pattern=".*\S.*"
                  placeholder="Thailand"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </label>
              <label>
                Start date
                <input
                  type="date"
                  required
                  value={draft.start}
                  onChange={(e) => setDraft({ ...draft, start: e.target.value })}
                />
              </label>
              <label>
                End date
                <input
                  type="date"
                  required
                  min={draft.start || undefined}
                  value={endDate}
                  onChange={(e) =>
                    setDraft({ ...draft, days: distance(draft.start, e.target.value) + 1 })
                  }
                />
              </label>
              <label>
                Duration (days)
                <input
                  type="number"
                  required
                  min={last}
                  max={366}
                  value={draft.days || ""}
                  onChange={(e) => setDraft({ ...draft, days: Number(e.target.value) })}
                />
              </label>
              <label>
                Travellers
                <input
                  type="number"
                  required
                  min={1}
                  value={draft.people || ""}
                  onChange={(e) => setDraft({ ...draft, people: Number(e.target.value) })}
                />
              </label>
              {last > 1 && (
                <small className="full">
                  Changing the start date shifts all plans together. Move or remove plans through
                  day {last} before shortening past that day.
                </small>
              )}
              <label className="full">
                Total budget (LKR)
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={draft.budget || ""}
                  onChange={(e) => setDraft({ ...draft, budget: Number(e.target.value) })}
                />
              </label>
              <label className="full">
                Trip notes
                <textarea
                  rows={3}
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                />
              </label>
            </>
          ) : (
            <>
              <label className="full">
                Plan type
                <select
                  value={item.type}
                  onChange={(e) => changeItem({ type: e.target.value as Item["type"] })}
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="full">
                {flight ? "Airline or flight number" : "Title"}
                <input
                  required
                  pattern=".*\S.*"
                  value={item.title}
                  onChange={(e) => changeItem({ title: e.target.value })}
                />
              </label>
              <label>
                {flight ? "Departure airport" : "Location"}
                <input
                  list={flight ? "airports" : undefined}
                  required={flight}
                  value={item.from}
                  onChange={(e) => changeItem({ from: e.target.value })}
                />
              </label>
              <label>
                {flight ? "Arrival airport" : "Destination"}
                <input
                  list={flight ? "airports" : undefined}
                  required={flight}
                  value={item.to}
                  onChange={(e) => changeItem({ to: e.target.value })}
                />
              </label>
              <datalist id="airports">
                {airports.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
              <label>
                {flight ? "Departure date" : "Start date"}
                <select
                  value={item.day}
                  onChange={(e) => {
                    const day = Number(e.target.value);
                    changeItem({
                      day,
                      until: Math.min(dates.length - 1, day + item.until - item.day),
                    });
                  }}
                >
                  {dates.map((d, i) => (
                    <option key={d} value={i}>
                      {display(d)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {flight ? "Departure time" : "Start time"}
                <input
                  type="time"
                  required
                  value={item.time}
                  onChange={(e) => changeItem({ time: e.target.value })}
                />
              </label>
              <label>
                {flight ? "Arrival date" : "End date"}
                <select
                  value={item.until}
                  onChange={(e) => changeItem({ until: Number(e.target.value) })}
                >
                  {dates.map(
                    (d, i) =>
                      i >= item.day && (
                        <option key={d} value={i}>
                          {display(d)}
                        </option>
                      ),
                  )}
                </select>
              </label>
              <label>
                {flight ? "Arrival time" : "End time"}
                <input
                  type="time"
                  required={flight}
                  value={item.end}
                  onChange={(e) => changeItem({ end: e.target.value })}
                />
              </label>
              {invalidTime && (
                <small className="full warn">Choose a later end time or another end date.</small>
              )}
              <label>
                Total cost (LKR)
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={item.cost || ""}
                  onChange={(e) => changeItem({ cost: Number(e.target.value) })}
                />
              </label>
              <label className="booked">
                <input
                  type="checkbox"
                  checked={item.booked}
                  onChange={(e) => changeItem({ booked: e.target.checked })}
                />
                Booked
              </label>
              <label className="full">
                Notes
                <textarea
                  rows={2}
                  value={item.notes}
                  onChange={(e) => changeItem({ notes: e.target.value })}
                />
              </label>
            </>
          )}
          <div className="full section-top">
            <div>
              {(mode === "trip" ? draft.id : item.id) && (
                <button type="button" className="warn" onClick={remove}>
                  Delete {mode === "trip" ? "trip" : "plan"}
                </button>
              )}
            </div>
            <button className="primary">Save {mode === "trip" ? "trip" : "plan"}</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
