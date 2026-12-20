"use client";
import {NewTrip,Explore} from "./wizard";
import {DayTools,PlanTools,flexible,swap} from "./day-tools";
import Packing from "./packing";
import FlightTimes, { HotelTimes } from "./flight-times";
import dynamic from "next/dynamic";
import { PageView, track } from "../metrics";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import {
  type Trip,
  type Item,
  sample,
  thailand,
  withSamples,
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
import "leaflet/dist/leaflet.css";
import "./route-map.css";
const RouteMap = dynamic(() => import("./route-map"), {
  ssr: false,
  loading: () => (
    <div className="route-panel" role="status">
      Loading route map…
    </div>
  ),
});
const tripDates = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
});
const key = "ayaale.trips.v1";
const icons = { Flight: "✈", Stay: "⌂", Activity: "✧", Food: "☕", Transport: "↗", Other: "•" };
const airports = [
  "Colombo (CMB)",
  "Ho Chi Minh City (SGN)",
  "Da Nang (DAD)",
  "Hanoi (HAN)",
  "Kuala Lumpur (KUL)",
  "Bangkok (BKK)",
  "Phuket (HKT)",
  "Singapore (SIN)",
  "Dubai (DXB)",
];
function TripSummary({ trip }: { trip: Trip }) {
  const plans = [...trip.items].sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const stays = plans.filter(i => i.type === "Stay");
  const flights = plans.filter(i => i.type === "Flight");
  const places = new Set<string>();
  for (const plan of plans) {
    const place = plan.type === "Stay" ? plan.from.split(",").at(-1)?.trim()
      : plan.type === "Transport" ? plan.to.trim() : "";
    if (place && plan.type === "Stay" && [...places].some(city => place.endsWith(" " + city))) continue;
    if (place && !/airport|pier|\([a-z]{3}\)$/i.test(place)) places.add(place);
  }
  if (!places.size) {
    for (const plan of plans) {
      const place = (plan.to || plan.from).replace(/\s*\([a-z]{3}\)$/i, "").trim();
      if (place) places.add(place);
    }
  }
  const total = plans.reduce((sum, i) => sum + i.cost, 0);
  const count = (n: number, unit: string) => n + " " + unit + (n === 1 ? "" : "s");
  return (
    <>
      <span className="summary-route">
        {[...places].slice(0, 4).join(" → ") || (plans.length ? "Locations to be added" : "Start planning your itinerary")}
        {places.size > 4 && " +" + (places.size - 4)}
      </span>
      <span className="summary-counts">
        <span>{count(trip.people, "traveller")}</span>
        <span>{count(flights.length, "flight")}</span>
        <span>{count(stays.length, "stay")}</span>
      </span>
      <span className="summary-cost">
        <span>Planned cost <strong>{amount(total)}</strong></span>
        {trip.budget > 0 && <span>Budget <strong>{amount(trip.budget)}</strong></span>}
      </span>
      {trip.budget > 0 && (
        <span className="summary-meter">
          <progress aria-label="Budget used" max={trip.budget} value={Math.min(total, trip.budget)} />
          {total > trip.budget && <span>{amount(total - trip.budget)} over budget</span>}
        </span>
      )}
    </>
  );
}

export default function Planner({ account, aiEnabled = false }: { account?: string; aiEnabled?: boolean }) {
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
  const [panel, setPanel] = useState("Itinerary");
  const [mapOpen, setMapOpen] = useState<boolean>();
  const [selectedDay, setSelectedDay] = useState(-1);
  const current = selected ? trips.find((t) => t.id === selected) : undefined;
  useEffect(() => {
    function syncTrip() {
      setPanel("Itinerary");
      setMapOpen(undefined);
      select(new URLSearchParams(window.location.hash.slice(1)).get("trip") ?? "");
      setSelectedDay(-1);
      if (modal.current?.open) modal.current.close();
    }
    const frame = requestAnimationFrame(syncTrip);
    window.addEventListener("hashchange", syncTrip);
    window.addEventListener("popstate", syncTrip);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", syncTrip);
      window.removeEventListener("popstate", syncTrip);
    };
  }, []);
  function openTrip(id: string, replace = false) {
    const hash = id ? "#" + new URLSearchParams({ trip: id }) : "";
    if (replace) window.history.replaceState(null, "", window.location.pathname + window.location.search + hash);
    else window.history.pushState(null, "", window.location.pathname + window.location.search + hash);
    setPanel("Itinerary");
    setMapOpen(undefined);
    select(id);
    setSelectedDay(-1);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (account) {
      const c = new AbortController();
      void fetch("/api/trips", { cache: "no-store", signal: c.signal })
        .then(async (res) => {
          if (!res.ok) throw Error();
          const data = await res.json();
          if (c.signal.aborted) return;
          const list: Trip[] = data === null ? [sample, thailand] : data.plans;
          if (!Array.isArray(list) || !list.every(valid)) throw Error();
          revision.current = data?.revision ?? null;
          setTrips(withSamples(list));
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
        const list: Trip[] = saved ? JSON.parse(saved) : [sample, thailand];
        if (!Array.isArray(list) || !list.every(valid)) throw Error();
        setTrips(withSamples(list));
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
  const [history,remember]=useState<{before:Trip;after:Trip}[]>([])
  function undo(){
    const last=history.at(-1)
    if(!last||last.after!==current)return
    save(trips.map(t=>t===current?last.before:t))
    remember(history.slice(0,-1))
    if(selectedDay>=last.before.days)setSelectedDay(-1)
  }
  function update(t: Trip) {
    if(current&&current.id===t.id)remember([...(history.at(-1)?.after===current?history.slice(-9):[]),{before:current,after:t}])

    save(current?.id === t.id
      ? trips.map(x => x.id === t.id ? t : x)
      : [t, ...trips.filter(x => x.id !== t.id)]);
    if (selected !== t.id) openTrip(t.id);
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
    if (!confirm(mode === "trip" ? "Delete this trip and all its plans?" : item.booked||item.locked?"Remove this protected plan?":"Remove this item?"))
      return;
    if (mode === "trip") {
      save(trips.filter((x) => x.id !== draft.id));
      openTrip("", true);
    } else if (current) update({ ...current, items: current.items.filter((x) => x.id !== item.id) });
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
  const flights =
    current?.items
      .filter((i) => i.type === "Flight")
      .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)) ?? [];
  const stay = item.type === "Stay";
  const hotels = current?.items
    .filter((i) => i.type === "Stay")
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)) ?? [];
  const dates = Array.from({ length: current?.days ?? 0 }, (_, i) => shift(current!.start, i));
  const flight = item.type === "Flight";
  const last = Math.max(1, ...draft.items.map((i) => i.until + 1));
  const endDate =
    draft.start && draft.days > 0 && draft.days <= 366 ? shift(draft.start, draft.days - 1) : "";
  const invalidTime = item.until === item.day && !!item.end && item.end <= item.time && !flight;
  return (
    <div className="trips">
      <main>
        <PageView page="Trips" />
        {selected ? (
          <div className="trip-tools">
            <button onClick={() => openTrip("")}>← My trips</button>
            {current&&history.at(-1)?.after===current&&<button onClick={undo}>↶ Undo last change</button>}
          </div>
        ) : <>
        {!account && (
          <div className="my-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d5ded6] bg-white p-5">
            <div>
              <strong>Take your trips with you</strong>
              <p>Sign in with Google or email to save plans across devices.</p>
            </div>
            <Link className="primary text-sm font-semibold" href="/account">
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
          <h1 className="trip-list-heading">My trips ({trips.length})</h1>
          <NewTrip signedIn={!!account} aiEnabled={aiEnabled} ready={ready} manual={() => tripForm({ ...blank, start: new Date().toLocaleDateString("sv-SE") })}
            create={trip=>{track("Trip created"); update(trip)}} />
        </div>
        {trips.length > 0 && (
          <div className="trip-list" role="group" aria-label="My trips">
            {trips.map(t => (
              <button key={t.id}
                onClick={() => openTrip(t.id)}>
                <span className="trip-choice-title">
                  <strong>{t.name}</strong>
                  <svg aria-hidden="true" viewBox="0 0 20 20">
                    <circle cx="10" cy="10" r="10" fill="currentColor" />
                    <path d="M5 10h10m-4-4 4 4-4 4" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="trip-choice-info">
                  <span>{tripDates.formatRange(new Date(t.start), new Date(shift(t.start, t.days - 1)))}</span>
                  <small>{t.days} {t.days === 1 ? "day" : "days"}</small>
                </span>
                <TripSummary trip={t} />
              </button>
            ))}
          </div>
        )}
        </>}
        {notice && <p role="alert">{notice}</p>}
        {!current && !notice && <p>{selected ? "This trip is unavailable in this browser or account." : "Where to next?"}</p>}
        {current && (
          <div className="workspace">
            <div className="trip-intro">
              <section className="journey">
                <div className="journey-title">
                  <h1>{current.name}</h1>
                  <span className="trip-kicker">
                    {current.sample ? "Sample itinerary" : "My itinerary"}
                  </span>
                </div>
                <p className="journey-details">
                  <span>
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                      <rect x="3" y="5" width="18" height="16" rx="3" />
                      <path d="M7 3v4m10-4v4M3 10h18" />
                    </svg>
                    {display(current.start)}{current.days > 1 && " – " + display(dates[dates.length - 1])}
                  </span>
                  <span>{current.days === 1 ? "Day trip" : current.days + " days · " + (current.days - 1) + (current.days === 2 ? " night" : " nights")}</span>
                  <span>
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                      <circle cx="12" cy="7" r="4" />
                      <path d="M4 21v-2a8 6 0 0 1 16 0v2" />
                    </svg>
                    {current.people} {current.people === 1 ? "traveller" : "travellers"}
                  </span>
                </p>
                <div className="trip-actions">
                  <button
                    onClick={() => {
                      setMapOpen(true);
                      document.getElementById("trip-route")?.scrollIntoView({ block: "start" });
                    }}
                  >
                    View map
                  </button>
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
                      setSelectedDay(-1);
                      requestAnimationFrame(() => window.print());
                    }}
                  >
                    Print / PDF
                  </button>
                </div>
              </section>
              {current.sample && (
                <small className="sample-note">
                  Sample hotels are fictional. Pins show approximate areas. Times and prices are estimates. Nothing is booked.
                </small>
              )}
            </div>
            <div className="planner-tabs" role="group" aria-label="Trip sections">
              {["Itinerary", "Flights", "Hotels", "Packing", "Budget", "Notes"].map(name => (
                <button key={name} aria-pressed={panel === name} onClick={e => {
                  setPanel(name);
                  e.currentTarget.scrollIntoView?.({block: "nearest", inline: "nearest"});
                }}>
                  {name}
                  {name === "Flights" && <span>{flights.length}</span>}
                  {name === "Hotels" && <span>{hotels.length}</span>}
                </button>
              ))}
            </div>
            <div className="route-slot" id="trip-route">
              <RouteMap
                key={current.id + ":" + (panel === "Itinerary" ? selectedDay : -1)}
                initialDay={panel === "Itinerary" ? selectedDay : -1}
                open={mapOpen}
                onToggle={setMapOpen}
                trip={current}
                onHomePin={(pin) => {
                  if (current.home) update({ ...current, home: { ...current.home, pin } });
                }}
                onPin={(id, field, point) =>
                  update({
                    ...current,
                    items: current.items.map((i) =>
                      i.id === id ? { ...i, [field === "from" ? "fromPin" : "toPin"]: point } : i,
                    ),
                  })
                }
              />
            </div>
            <section className="itinerary" data-active={panel === "Itinerary"}>
              <div className="section-top">
                <h2>Itinerary</h2>
                <button className="primary" onClick={() => itemForm({ ...empty, day: Math.max(0, selectedDay), until: Math.max(0, selectedDay) })}>
                  ＋ Add plan
                </button>
              </div>
              <div className="trip-actions types" role="group" aria-label="Itinerary days">
                <button aria-pressed={selectedDay === -1} onClick={() => setSelectedDay(-1)}>All days</button>
                {dates.map((date, day) => (
                  <button key={date} aria-pressed={selectedDay === day}
                    onClick={() => setSelectedDay(day)}>
                    Day {day + 1}
                    <small>{display(date).slice(0, -5)}</small>
                  </button>
                ))}
              </div>
              {selectedDay <= 0 && (
              <section className="home-leg">
                <div className="section-top">
                  <h2>Leaving home</h2>
                  <button onClick={() => tripForm(current)}>
                    {current.home ? "Edit start" : "Set home"}
                  </button>
                </div>
                {current.home ? (
                  <p>
                    <b>
                      {current.home.time || "Time not set"} ·{" "}
                      {display(shift(current.start, current.home.previous ? -1 : 0))}
                    </b>
                    <br />
                    {current.home.place}
                    {flights[0] && " → " + flights[0].from}
                  </p>
                ) : (
                  <p>Set your starting town and the time you leave for the airport.</p>
                )}
                {current.home &&
                  !current.home.previous &&
                  current.home.time &&
                  flights[0]?.day === 0 &&
                  current.home.time >= flights[0].time && (
                    <small className="warn">
                      Check your departure time. You may need to leave the day before.
                    </small>
                  )}
              </section>
              )}
              {dates.map((date, day) => {
                if (selectedDay !== -1 && selectedDay !== day) return null;
                const plans = current.items
                  .filter((i) => i.day === day)
                  .sort((a, b) => a.time.localeCompare(b.time));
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
                          })
                        }
                      >
                        ＋ Add
                      </button>
                    </div>
                    {plans.length > 0 && (
                      <div className="day-stats">
                        <span>{plans.length} {plans.length === 1 ? "plan" : "plans"}</span>
                        <strong>{amount(plans.reduce((sum, plan) => sum + plan.cost, 0))}</strong>
                      </div>
                    )}
                    <DayTools trip={current} plans={plans} save={update} day={day} edit={itemForm}/>
                    {!plans.length && <p className="empty">No plans yet</p>}
                    {plans.map((i) => (
                      <div className="plan" key={i.id} draggable={flexible(i)}
                        onDragStart={e=>e.dataTransfer.setData("application/x-ayaale-plan",i.id)}
                        onDragOver={e=>{if(flexible(i))e.preventDefault()}}
                        onDrop={e=>{
                          e.preventDefault()
                          const source=plans.find(p=>p.id===e.dataTransfer.getData("application/x-ayaale-plan"))
                          if(source)swap({trip:current,plans,save:update},source,i)
                        }}>
                        <div className="clock">
                          {i.time}
                          <small>{i.type === "Flight" ? "Departs" : i.type === "Stay" ? "Check-in" : i.end && "– " + i.end}</small>
                        </div>
                        <span className="symbol" aria-hidden>
                          {icons[i.type]}
                        </span>
                        <div className="plan-body">
                          <small>
                            {i.type}
                            {i.booked ? " · Booked" : ""}
                            {i.type !== "Stay" && i.until > day ? " · Until " + display(dates[i.until]) : ""}
                          </small>
                          <button onClick={() => itemForm(i)}>{i.title}</button>
                          {i.type === "Flight" ? (
                            <FlightTimes item={i} start={current.start} />
                          ) : i.type === "Stay" ? (
                            <HotelTimes item={i} start={current.start} />
                          ) : (
                            <p>
                              {i.from}
                              {i.to && " → " + i.to}
                            </p>
                          )}
                          {i.notes && <p>{i.notes}</p>}
                          <PlanTools trip={current} item={i} plans={plans} save={update} edit={itemForm}/>
                        </div>
                        <div className="plan-cost">
                          {amount(i.cost)}
                          <button onClick={() => itemForm(i)} aria-label={"Edit " + i.title}>
                            Edit
                          </button>
                        </div>
                      </div>
                    ))}
                    <Explore trip={current} plans={plans} add={itemForm} />
                  </section>
                );
              })}
            </section>
            <div className="packing-pane" data-active={panel === "Packing"}>
              <Packing key={current.id} bags={current.bags} save={(bags) => update({ ...current, bags })} />
            </div>
            <div className="trip-side">
              <section data-active={panel === "Budget"}>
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
                      {total > current.budget ? "over budget" : "left"} of {amount(current.budget)}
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
              <section data-active={panel === "Flights"}>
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
                      <button onClick={() => itemForm(i)}>{i.title}</button>
                      <FlightTimes item={i} start={current.start} />
                    </div>
                  ))}
                <small>Times are local to each airport.</small>
              </section>
              <section data-active={panel === "Hotels"}>
                <div className="section-top">
                  <h2>Hotels</h2>
                  <button onClick={() => itemForm({
                    ...empty, type: "Stay", time: "14:00",
                    until: current.days > 1 ? 1 : 0, end: current.days > 1 ? "11:00" : "18:00",
                  })}>＋ Hotel</button>
                </div>
                {!hotels.length && <p>Add your hotel and check-in details.</p>}
                {hotels.map((i) => (
                  <div className="leg" key={i.id}>
                    <button onClick={() => itemForm(i)}>{i.title}</button>
                    <HotelTimes item={i} start={current.start} />
                  </div>
                ))}
                <small>Times are local to each hotel.</small>
              </section>
              <section data-active={panel === "Notes"}>
                <div className="section-top">
                  <h2>Trip notes</h2>
                  <button onClick={() => tripForm(current)}>Edit</button>
                </div>
                <p>{current.notes || "Add reminders, bookings and packing notes."}</p>
              </section>
            </div>
          </div>
        )}
        {(!selected || (current && notice && !saving)) && <div className="local-tools">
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
            <button disabled={!ready} onClick={() => tripForm({ ...thailand, id: "" })}>
              Thailand template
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
                setSelectedDay(-1);
              } catch {
                alert("Choose a valid Ayaale trips backup.");
              }
            }}
          />
        </div>}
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
                !current || invalidTime ||
                !item.title.trim() ||
                (flight && (!item.from.trim() || !item.to.trim()))
              )
                return;
              const previous=current.items.find(x=>x.id===item.id)
              if((previous?.locked||previous?.booked)&&!confirm("Save manual changes to this protected plan?"))return
              if(stay&&item.until>item.day&&current.items.some(x=>x.id!==item.id&&x.type==="Stay"&&x.until>x.day&&x.day<item.until&&x.until>item.day)){
                alert("These nights already have a hotel. Adjust the existing stay first.")
                return
              }
              update({
                ...current,
                items: [
                  ...current.items.filter((x) => x.id !== item.id),
                  { ...item, id: item.id || crypto.randomUUID() },
                ],
              });
            }
            setSelectedDay(mode === "item" && selectedDay >= 0 ? item.day : -1);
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
              <label className="full">
                Home · Starting town or coordinates
                <input
                  pattern=".*\S.*"
                  placeholder="e.g. Kegalle or latitude, longitude"
                  value={draft.home?.place ?? ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      home: e.target.value
                        ? {
                            place: e.target.value,
                            time: draft.home?.time ?? "",
                            previous: draft.home?.previous ?? false,
                          }
                        : undefined,
                    })
                  }
                />
              </label>
              {draft.home && (
                <>
                  <label>
                    Leave home
                    <input
                      type="time"
                      value={draft.home.time}
                      onChange={(e) =>
                        setDraft({ ...draft, home: { ...draft.home!, time: e.target.value } })
                      }
                    />
                  </label>
                  <label>
                    Departure day
                    <select
                      value={draft.home.previous ? "before" : "start"}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          home: { ...draft.home!, previous: e.target.value === "before" },
                        })
                      }
                    >
                      <option value="start">First day</option>
                      <option value="before">Day before</option>
                    </select>
                  </label>
                  <small className="full">
                    Use a nearby town for privacy. You can adjust the Home pin on the map after
                    saving. Your backup includes the location.
                  </small>
                </>
              )}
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
                {flight ? "Airline or flight number" : stay ? "Hotel name" : "Title"}
                <input
                  required
                  pattern=".*\S.*"
                  value={item.title}
                  onChange={(e) => changeItem({ title: e.target.value })}
                />
              </label>
              <label>
                {flight ? "Departure airport" : stay ? "Hotel location or address" : "Location"}
                <input
                  list={flight ? "airports" : undefined}
                  required={flight || stay}
                  value={item.from}
                  onChange={(e) => changeItem({ from: e.target.value, fromPin: undefined })}
                />
              </label>
              {(!stay || item.to) && <label>
                {flight ? "Arrival airport" : "Destination"}
                <input
                  list={flight ? "airports" : undefined}
                  required={flight}
                  value={item.to}
                  onChange={(e) => changeItem({ to: e.target.value, toPin: undefined })}
                />
              </label>}
              <datalist id="airports">
                {airports.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
              <label>
                {flight ? "Departure date" : stay ? "Check-in date" : "Start date"}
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
                {flight ? "Departure time" : stay ? "Check-in time" : "Start time"}
                <input
                  type="time"
                  required
                  value={item.time}
                  onChange={(e) => changeItem({ time: e.target.value })}
                />
              </label>
              <label>
                {flight ? "Arrival date" : stay ? "Check-out date" : "End date"}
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
                {flight ? "Arrival time" : stay ? "Check-out time" : "End time"}
                <input
                  type="time"
                  required={flight || stay}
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
              <label className="booked"><input type="checkbox" checked={!!item.locked} onChange={e=>changeItem({locked:e.target.checked})}/> Lock during regeneration</label>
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
