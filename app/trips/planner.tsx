"use client";
import DatePicker from "../calendar/date-picker";
import HotelLogo from "../hotel-logo";
import { samples, makeSample } from "./samples";
import Group, { unread } from "./group";
import { captureInvite, Join, Members, type Manage } from "./members";
import type { Access, Snapshot } from "./members-model";
import { NewTrip } from "./wizard";
import { startDates, type StartDates } from "./start-dates";
import { RoadCheck, useRoadTimes } from "./road-check";
import { schedule } from "./schedule";
import { PlanTools, flexible, swap } from "./day-tools";
import { Overview, DayReview } from "./day-review";
import { TripActions } from "./trip-actions";
import { status, dayCity, protectedItem } from "./discovery";
import { city, restaurants } from "./sri-lanka";
import Packing from "./packing";
import FlightTimes, { HotelTimes } from "./flight-times";
import dynamic from "next/dynamic";
import { PageView, track } from "../metrics";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import {
  type Trip,
  blank,
  type Item,
  empty,
  shift,
  display,
  distance,
  amount,
  categories,
  valid,
} from "./model";
import "./trips.css";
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
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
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
/** On phones a trip that is under way opens on today. Otherwise every day shows. */
function openingDay(trip: Trip) {
  if (!window.matchMedia("(max-width: 900px)").matches) return -1;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" });
  const day = distance(trip.start, today);
  return day >= 0 && day < trip.days ? day : -1;
}
function TripSummary({ trip }: { trip: Trip }) {
  const plans = [...trip.items].sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const stays = plans.filter((i) => i.type === "Stay");

  const places = new Set<string>(trip.guide?.stops.map((id) => city(id).name));
  for (const plan of trip.guide ? [] : plans) {
    const place =
      plan.type === "Stay"
        ? plan.from.split(",").at(-1)?.trim()
        : plan.type === "Transport"
          ? plan.to.trim()
          : "";
    if (place && plan.type === "Stay" && [...places].some((city) => place.endsWith(" " + city)))
      continue;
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
        {[...places].slice(0, 4).join(" → ") ||
          (plans.length ? "Locations to be added" : "Start planning your itinerary")}
        {places.size > 4 && " +" + (places.size - 4)}
      </span>
      <span className="summary-counts">
        <span>{count(trip.people, "traveller")}</span>
        <span>
          {count(plans.filter((i) => i.type === "Activity").length, "activity").replace(
            "activitys",
            "activities",
          )}
        </span>
        <span>{count(stays.length, "stay")}</span>
      </span>
      <span className="summary-cost">
        <span>
          Planned cost <strong>{amount(total)}</strong>
        </span>
        {trip.budget > 0 && (
          <span>
            Budget <strong>{amount(trip.budget)}</strong>
          </span>
        )}
      </span>
      {trip.budget > 0 && (
        <span className="summary-meter">
          <progress
            aria-label="Budget used"
            max={trip.budget}
            value={Math.min(total, trip.budget)}
          />
          {total > trip.budget && <span>{amount(total - trip.budget)} over budget</span>}
        </span>
      )}
    </>
  );
}

import { useCatalogue } from "./catalogue-context";
import type { Hotel } from "../card";
import OfferList, { SavedOffer } from "./offer-list";
import { openStays, type OpenStay } from "./stay-offers";
export default function Planner({
  account,
  isTraveller = false,
  aiEnabled = false,
}: {
  account?: string;
  isTraveller?: boolean;
  aiEnabled?: boolean;
}) {
  const catalogue = useCatalogue();
  const revision = useRef<string | null>(null);
  const pending = useRef(Promise.resolve());
  const [ready, setReady] = useState(!account);
  const [saving, setSaving] = useState(false);
  const [guest, setGuest] = useState(false);
  const [history, remember] = useState<{ before: Trip; after: Trip }[]>([]);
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
  const [group, groupBy] = useState("All");
  const [access, setAccess] = useState<Access[]>([]);
  const [invite, setInvite] = useState("");
  const [linkedDates, setLinkedDates] = useState<StartDates>();
  // Counts links with dates, so each one starts a new form and closing it keeps the form.
  const [links, countLinks] = useState(0);
  const [deleted, setDeleted] = useState<{ trip: Trip; index: number }>();
  const versions = useRef(new Map<string, string>());
  const generation = useRef(0);
  const saveFailed = useRef(false);
  const [blocked, block] = useState(false);
  const team = access.find((a) => a.trip === selected);
  const shared = team && team.role !== "Owner" ? team : undefined;
  const viewer = shared?.role === "Viewer";
  const listed = trips.filter(
    (t) =>
      group === "All" ||
      status(t) === group ||
      (group === "Shared with me" && t.id.startsWith("shared:")),
  );
  function install(data: Snapshot) {
    const all = [...data.plans, ...data.shared];
    if (!all.every(valid)) throw Error();
    revision.current = data.revision;
    versions.current = new Map(data.access.map((a) => [a.owner, a.revision]));
    setTrips(all);
    setAccess(data.access);
  }
  function dismiss() {
    try {
      sessionStorage.removeItem("ayaale.invite");
    } catch {}
    setInvite("");
  }
  const manage: Manage = async (data) => {
    if (!account || saving || blocked || !ready) return;
    const requestId = ++generation.current;
    setSaving(true);
    setNotice("");
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account,
          owner: team?.owner ?? account,
          team: team?.id,
          revision: shared ? versions.current.get(shared.owner) : revision.current,
          ...data,
        }),
      });
      if (!res.ok) {
        setNotice(
          res.status === 409
            ? "Trip changed. Refresh and retry."
            : data.action === "accept"
              ? "This link expired, was revoked or has already been used."
              : "Could not update trip members. Please retry.",
        );
        return;
      }
      const result = await res.json();
      const fresh = await fetch("/api/trips", { cache: "no-store" });
      if (!fresh.ok) throw Error();
      const latest = await fresh.json();
      if (requestId !== generation.current) return;
      install(latest);
      if (result.joined) {
        dismiss();
        openTrip(result.joined, true);
      }
      return result.link ?? "saved";
    } catch {
      setNotice("Could not confirm changes. Refresh before retrying.");
    } finally {
      if (requestId === generation.current) setSaving(false);
    }
  };
  useEffect(() => {
    if (!account || !ready || saving || blocked) return;
    const controller = new AbortController();
    let fetching = false;
    async function sync() {
      if (
        document.hidden ||
        fetching ||
        document.querySelector(".trips dialog[open], .trips textarea:focus, .trips input:focus")
      )
        return;
      fetching = true;
      const start = generation.current;
      try {
        const r = await fetch("/api/trips", { cache: "no-store", signal: controller.signal });
        if (r.status === 401 && !controller.signal.aborted) {
          setTrips([]);
          setAccess([]);
          setReady(false);
          setNotice("Sign in again to access trips.");
          return;
        }
        if (!r.ok) throw Error();
        const data: Snapshot = await r.json();
        if (
          start !== generation.current ||
          controller.signal.aborted ||
          document.querySelector(".trips dialog[open], .trips textarea:focus, .trips input:focus")
        )
          return;
        if (
          data.revision !== revision.current ||
          data.access.some((a) => versions.current.get(a.owner) !== a.revision) ||
          data.access.length !== access.length
        ) {
          install(data);
          remember([]);
          setNotice(
            selected &&
              selected.startsWith("shared:") &&
              !data.shared.some((t) => t.id === selected)
              ? "You no longer have access to this trip."
              : "",
          );
        } else setNotice((n) => (n === "Sync paused. Retrying…" ? "" : n));
      } catch {
        if (!controller.signal.aborted) setNotice("Sync paused. Retrying…");
      } finally {
        fetching = false;
      }
    }
    const timer = setInterval(sync, 15000);
    window.addEventListener("focus", sync);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, [account, ready, saving, blocked, access.length, selected]);

  const roads = useRoadTimes();
  const [checkingRoads, setCheckingRoads] = useState(false);
  // Undefined until a day is picked, so an open trip starts on its opening day.
  const [pickedDay, setSelectedDay] = useState<number>();
  const dayRow = useRef<HTMLDivElement>(null);
  const groupConfirmed = (id: string) => !!team?.board?.decisions?.some((d) => d.activity === id);
  const current = selected ? trips.find((t) => t.id === selected) : undefined;
  const selectedDay = pickedDay ?? (current ? openingDay(current) : -1);
  useEffect(() => {
    const row = dayRow.current;
    const day = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !day) return;
    const { left, right } = day.getBoundingClientRect();
    const box = row.getBoundingClientRect();
    // Later days start out of sight on phones.
    if (left < box.left || right > box.right)
      row.scrollLeft += left - box.left - (box.width - (right - left)) / 2;
  }, [current?.id, selectedDay]);
  useEffect(() => {
    function syncTrip() {
      setInvite(captureInvite());
      const linked = startDates(window.location.hash);
      if (linked) {
        setLinkedDates(linked);
        countLinks((n) => n + 1);
        // Use the link once, so a refresh does not open the form again.
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
      setPanel("Itinerary");
      setMapOpen(undefined);
      select(new URLSearchParams(window.location.hash.slice(1)).get("trip") ?? "");
      setSelectedDay(undefined);
      if (modal.current?.open) modal.current.close();
    }
    // Site links to this page don't reload it, so close the open trip and show the list.
    function showList(e: MouseEvent) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!(e.target as Element).closest('a[href="/trips"]')) return;
      setPanel("Itinerary");
      setMapOpen(undefined);
      select("");
      setSelectedDay(undefined);
    }
    const frame = requestAnimationFrame(syncTrip);
    window.addEventListener("click", showList);
    window.addEventListener("hashchange", syncTrip);
    window.addEventListener("popstate", syncTrip);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("click", showList);
      window.removeEventListener("hashchange", syncTrip);
      window.removeEventListener("popstate", syncTrip);
    };
  }, []);
  function openTrip(id: string, replace = false) {
    const hash = id ? "#" + new URLSearchParams({ trip: id }) : "";
    if (replace)
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search + hash,
      );
    else
      window.history.pushState(null, "", window.location.pathname + window.location.search + hash);
    setPanel("Itinerary");
    setMapOpen(undefined);
    groupBy("All");
    setDeleted(undefined);
    select(id);
    setSelectedDay(undefined);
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
          install(data);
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
        const list: Trip[] = saved ? JSON.parse(saved) : [];
        if (!Array.isArray(list) || !list.every(valid)) throw Error();
        setTrips(list);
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
  function save(list: Trip[], changed?: Trip) {
    if (!ready || blocked) return;
    const remote = changed && access.find((a) => a.trip === changed.id && a.role !== "Owner");
    if (changed?.id.startsWith("shared:") && !remote) return;
    generation.current++;
    setTrips(list);
    try {
      if (account) {
        setSaving(true);
        setNotice("Saving…");
        const task = pending.current
          .then(async () => {
            if (saveFailed.current) return;
            const res = await fetch("/api/trips", {
              method: remote ? "POST" : "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(
                remote
                  ? {
                      account,
                      owner: remote.owner,
                      action:
                        remote.role === "Viewer" ||
                        (current?.bags !== changed?.bags && current?.items === changed?.items)
                          ? "personal"
                          : "edit",
                      team: remote.id,
                      plan: changed,
                      revision: versions.current.get(remote.owner),
                    }
                  : {
                      account,
                      plans: list.filter((t) => !t.id.startsWith("shared:")),
                      revision: revision.current,
                    },
              ),
            });
            if (!res.ok) throw Error();
            const rev = (await res.json()).revision;
            versions.current.set(remote?.owner ?? account, rev);
            if (!remote) revision.current = rev;
            if (pending.current === task) setNotice("");
          })
          .catch(() => {
            saveFailed.current = true;
            block(true);
            setNotice(
              "Saving paused. Another member may have edited this trip. Download a backup of your changes, then refresh to load the latest version.",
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

  function undo() {
    const last = history.at(-1);
    if (!last || last.after !== current) return;
    save(
      trips.map((t) => (t === current ? last.before : t)),
      last.before,
    );
    remember(history.slice(0, -1));
    if (selectedDay >= last.before.days) setSelectedDay(-1);
  }
  function restore() {
    if (!deleted) return;
    const { trip, index } = deleted;
    if (!trips.some((t) => t.id === trip.id))
      save([...trips.slice(0, index), trip, ...trips.slice(index)]);
    setDeleted(undefined);
  }
  function update(t: Trip) {
    if (viewer && current?.id === t.id && current.bags === t.bags && current.notes === t.notes)
      return;
    if (
      !shared &&
      current?.id === t.id &&
      current.days === t.days &&
      (current.items !== t.items || current.budget !== t.budget)
    ) {
      t = {
        ...t,
        revisions: [
          { at: new Date().toISOString(), items: current.items, budget: current.budget },
          ...(current.revisions ?? []),
        ].slice(0, 5),
      };
    } else if (current?.id === t.id && current.days !== t.days) t = { ...t, revisions: [] };
    if (
      current?.id === t.id &&
      current.items.some(
        (i) =>
          groupConfirmed(i.id) &&
          !t.items.some(
            (next) =>
              next.id === i.id && next.locked && next.title === i.title && next.type === "Activity",
          ),
      )
    ) {
      alert(
        "Ask the organiser to reopen voting under Group → Votes before removing, renaming or unlocking a confirmed activity.",
      );
      return;
    }
    if (!valid(t)) {
      setNotice("Check your trip details before saving.");
      return;
    }

    if (current && current.id === t.id)
      remember([
        ...(history.at(-1)?.after === current ? history.slice(-9) : []),
        { before: current, after: t },
      ]);

    save(
      current?.id === t.id
        ? trips.map((x) => (x.id === t.id ? t : x))
        : [t, ...trips.filter((x) => x.id !== t.id)],
      t,
    );
    if (selected !== t.id) openTrip(t.id);
  }
  function tripForm(t: Trip) {
    setDraft(t);
    setMode("trip");
    modal.current?.showModal();
  }
  function itemForm(i: Item) {
    setItem(
      i.id || !current
        ? i
        : {
            ...i,
            area: i.area ?? dayCity(current, i.day),
            from: i.from || (dayCity(current, i.day) ? city(dayCity(current, i.day)!).name : ""),
          },
    );
    setMode("item");
    modal.current?.showModal();
  }
  function changeItem(p: Partial<Item>) {
    setItem({ ...item, ...p });
  }
  function remove() {
    if (
      !confirm(
        mode === "trip"
          ? team?.members?.length
            ? "Delete this shared trip for everyone, including personal packing lists and notes? This cannot be undone."
            : team
              ? "Delete this trip, its plans, invitations and group details? This cannot be undone."
              : "Delete this trip and all its plans?"
          : item.booked || item.locked
            ? "Remove this protected plan?"
            : "Remove this item?",
      )
    )
      return;
    if (mode === "trip") {
      if (shared) return;
      save(trips.filter((x) => x.id !== draft.id));
      openTrip("", true);
      // The server also drops a trip's members and votes, so a group trip can't be put back whole.
      const index = trips.findIndex((x) => x.id === draft.id);
      if (!team && index >= 0) setDeleted({ trip: trips[index], index });
    } else if (current)
      update({ ...current, items: current.items.filter((x) => x.id !== item.id) });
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
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" });
  const open = current && !viewer ? openStays(current, today) : [];
  const [offers, setOffers] = useState<Hotel[]>();
  const [offerNow, tick] = useState(() => Date.now());
  useEffect(() => {
    if (!selected) return;
    let controller: AbortController | undefined;
    async function refresh() {
      if (document.hidden) return;
      controller?.abort();
      const c = (controller = new AbortController());
      try {
        const r = await fetch("/api/offers", { cache: "no-store", signal: c.signal });
        const list = r.ok ? await r.json() : undefined;
        if (!c.signal.aborted) setOffers(Array.isArray(list) ? list : undefined);
      } catch {
        if (!c.signal.aborted) setOffers(undefined);
      }
      if (!c.signal.aborted) tick(Date.now());
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      controller?.abort();
      window.removeEventListener("focus", refresh);
    };
  }, [selected]);
  function offerList(stay: OpenStay | undefined, onlyStays = false, day = stay?.day) {
    if (!current || viewer || day === undefined || !offers) return null;
    return (
      <OfferList
        key={current.id + "-" + day}
        trip={current}
        day={day}
        stay={stay}
        offers={offers}
        now={offerNow}
        roads={roads}
        update={update}
        onlyStays={onlyStays}
      />
    );
  }
  const total = current?.items.reduce((n, i) => n + i.cost, 0) ?? 0;
  const flights =
    current?.items
      .filter((i) => i.type === "Flight")
      .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)) ?? [];
  const stay = item.type === "Stay";
  const hotels =
    current?.items
      .filter((i) => i.type === "Stay")
      .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)) ?? [];
  const dates = Array.from({ length: current?.days ?? 0 }, (_, i) => shift(current!.start, i));
  const flight = item.type === "Flight";
  const last = Math.max(draft.guide?.stops.length ?? 1, ...draft.items.map((i) => i.until + 1));
  const endDate =
    draft.start && draft.days > 0 && draft.days <= 366 ? shift(draft.start, draft.days - 1) : "";
  const affectedDays =
    current && mode === "item"
      ? [...new Set([item.day, current.items.find((i) => i.id === item.id)?.day ?? item.day])].map(
          (day) => ({
            day,
            ...schedule(
              [
                ...current.items.filter((i) => i.id !== item.id && i.day === day),
                ...(item.day === day ? [item] : []),
              ],
              current.guide?.mode,
              roads,
            ),
          }),
        )
      : [];
  const invalidTime = item.until === item.day && !!item.end && item.end <= item.time && !flight;
  return (
    <div className="trips">
      <main>
        <PageView page="Trips" />
        {invite && (
          <Join
            key={invite}
            token={invite}
            account={account}
            busy={!ready || saving}
            manage={manage}
            dismiss={dismiss}
          />
        )}
        {selected ? (
          <div className="trip-tools">
            <button onClick={() => openTrip("")}>← My trips</button>
            {current && history.at(-1)?.after === current && (
              <button onClick={undo}>↶ Undo last change</button>
            )}
          </div>
        ) : (
          <>
            {isTraveller && (
              <div className="mt-8">
                <p className="text-2xl font-semibold tracking-tight text-[#14624f]">
                  Welcome, traveller!
                </p>
                <p className="mt-1">
                  {ready && trips.length > 0
                    ? "Pick up where you left off or start planning your next adventure."
                    : "Where in Sri Lanka would you like to go? Start a new trip or explore a sample itinerary."}
                </p>
              </div>
            )}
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
              <NewTrip
                key={links}
                dates={linkedDates}
                closed={() => setLinkedDates(undefined)}
                ready={ready}
                ai={aiEnabled}
                create={(trip) => {
                  setLinkedDates(undefined);
                  track("Trip created");
                  update(trip);
                }}
              />
            </div>
            {deleted && !blocked && (
              <p className="trip-deleted" role="status">
                “{deleted.trip.name}” deleted. <button onClick={restore}>Undo</button>
              </p>
            )}
            {trips.length > 0 && (
              <div className="lk-filter" role="group" aria-label="Trip status">
                {[
                  "All",
                  "Draft",
                  "Upcoming",
                  "Ongoing",
                  "Completed",
                  ...(access.some((a) => a.role !== "Owner") ? ["Shared with me"] : []),
                ].map((x) => (
                  <button key={x} aria-pressed={group === x} onClick={() => groupBy(x)}>
                    {x}
                  </button>
                ))}
              </div>
            )}
            {!!trips.length && !listed.length && <p>No trips in this group.</p>}
            {listed.length > 0 && (
              <div className="trip-list" role="group" aria-label="My trips">
                {listed.map((t) => (
                  <button key={t.id} onClick={() => openTrip(t.id)}>
                    <span className="trip-choice-title">
                      <strong>{t.name}</strong>
                      <svg aria-hidden="true" viewBox="0 0 20 20">
                        <circle cx="10" cy="10" r="10" fill="currentColor" />
                        <path
                          d="M5 10h10m-4-4 4 4-4 4"
                          fill="none"
                          stroke="white"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <span className="trip-choice-info">
                      <span>
                        {tripDates.formatRange(
                          new Date(t.start),
                          new Date(shift(t.start, t.days - 1)),
                        )}
                      </span>
                      <small>
                        {t.days} {t.days === 1 ? "day" : "days"}
                      </small>
                    </span>
                    <span className="lk-label">
                      {status(t)}
                      {t.id.startsWith("shared:")
                        ? " · Shared with me · " + access.find((a) => a.trip === t.id)?.role
                        : ""}
                    </span>
                    <TripSummary trip={t} />
                  </button>
                ))}
              </div>
            )}
            {ready && group === "All" && (
              <section className="trip-examples">
                <h2>Sample trips in Sri Lanka</h2>
                <p>
                  Start from Colombo with an editable draft. Dates, stops and budgets are flexible.
                </p>
                <div className="trip-list">
                  {samples.map((s) => (
                    <button key={s.name} onClick={() => update(makeSample(s, catalogue))}>
                      <span
                        className="sample-cover"
                        style={{ backgroundImage: "url(/map/" + s.image + ".webp)" }}
                      />
                      <span className="trip-choice-title">
                        <strong>{s.name}</strong>
                      </span>
                      <span className="trip-choice-info">
                        {s.days} days · {s.party} · {s.mode}
                      </span>
                      <span className="trip-choice-info">
                        Budget · LKR {s.budget.toLocaleString("en-US")}
                      </span>
                      <strong>Use this trip →</strong>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
        {notice && <p role="alert">{notice}</p>}
        {!current && !notice && (!!selected || (!trips.length && !ready)) && (
          <p>
            {selected
              ? "This trip is unavailable in this browser or account."
              : "Loading your trips…"}
          </p>
        )}
        {current && (
          <div className="workspace" data-viewer={viewer} data-shared={!!shared}>
            <div className="trip-intro">
              <section className="journey">
                <div className="journey-title">
                  <h1>{current.name}</h1>
                  <span className="trip-kicker">
                    {shared
                      ? "Shared with me"
                      : current.sample
                        ? "Sample itinerary"
                        : "My itinerary"}
                  </span>
                </div>
                <p className="journey-details">
                  <span>
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                      <rect x="3" y="5" width="18" height="16" rx="3" />
                      <path d="M7 3v4m10-4v4M3 10h18" />
                    </svg>
                    {display(current.start)}
                    {current.days > 1 && " – " + display(dates[dates.length - 1])}
                  </span>
                  <span>
                    {current.days === 1
                      ? "Day trip"
                      : current.days +
                        " days · " +
                        (current.days - 1) +
                        (current.days === 2 ? " night" : " nights")}
                  </span>
                  <span>
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                      <circle cx="12" cy="7" r="4" />
                      <path d="M4 21v-2a8 6 0 0 1 16 0v2" />
                    </svg>
                    {current.people} {current.people === 1 ? "traveller" : "travellers"}
                  </span>
                </p>
                <TripActions
                  key={current.id}
                  trip={current}
                  shared={!!shared}
                  save={update}
                  viewMap={() => {
                    setMapOpen(true);
                    // Waits for the map to open, so there is room to scroll to it.
                    requestAnimationFrame(() =>
                      document.getElementById("trip-route")?.scrollIntoView({ block: "start" }),
                    );
                  }}
                  edit={viewer ? undefined : () => tripForm(current)}
                  duplicate={() =>
                    tripForm({
                      ...current,
                      id: "",
                      sample: false,
                      name: current.name + " copy",
                      draft: true,
                      revisions: [],
                      items: current.items.map((i) => ({
                        ...i,
                        spent: undefined,
                        done: false,
                        booked: false,
                      })),
                    })
                  }
                  print={() => {
                    setSelectedDay(-1);
                    requestAnimationFrame(() => window.print());
                  }}
                />
              </section>
              {current.guide && (
                <p className="lk-path">
                  {city(current.guide.origin).name} →{" "}
                  {current.guide.stops.map((id) => city(id).name).join(" → ")} ·{" "}
                  {current.guide.mode} · {current.guide.party}
                </p>
              )}
              <Members
                key={current.id}
                account={account}
                access={team}
                trip={current.id}
                busy={saving || blocked}
                manage={manage}
              />
              <Overview trip={current} />
              {current.sample && (
                <small className="sample-note">
                  Sample hotels are fictional. Pins show approximate areas. Times and prices are
                  estimates. Nothing is booked.
                </small>
              )}
            </div>
            <div className="planner-tabs" role="group" aria-label="Trip sections">
              {["Itinerary", "Group", "Hotels", "Budget", "Packing", "Notes"].map((name) => (
                <button
                  key={name}
                  aria-pressed={panel === name}
                  onClick={(e) => {
                    setPanel(name);
                    e.currentTarget.scrollIntoView?.({ block: "nearest", inline: "nearest" });
                  }}
                >
                  {name}

                  {name === "Group" && unread(team, account) > 0 && (
                    <span aria-label="Unread updates">{unread(team, account)}</span>
                  )}
                  {name === "Hotels" && <span>{hotels.length}</span>}
                </button>
              ))}
            </div>
            <section data-active={panel === "Group"} className="group-pane">
              <Group
                key={current.id}
                trip={current}
                account={account}
                team={team}
                manage={manage}
                busy={saving || blocked}
              />
            </section>
            <section className="itinerary" data-active={panel === "Itinerary"}>
              <div className="section-top">
                <h2>Itinerary</h2>
                <button
                  className="primary"
                  onClick={() =>
                    itemForm({
                      ...empty,
                      day: Math.max(0, selectedDay),
                      until: Math.max(0, selectedDay),
                    })
                  }
                >
                  ＋ Add plan
                </button>
              </div>
              <div
                className="trip-actions types"
                role="group"
                aria-label="Itinerary days"
                ref={dayRow}
              >
                <button aria-pressed={selectedDay === -1} onClick={() => setSelectedDay(-1)}>
                  All days
                </button>
                {dates.map((date, day) => (
                  <button
                    key={date}
                    aria-pressed={selectedDay === day}
                    onClick={() => setSelectedDay(day)}
                  >
                    Day {day + 1}
                    <small>{display(date).slice(0, -5)}</small>
                  </button>
                ))}
              </div>
              {!viewer && selectedDay <= 0 && (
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
                    <p>Choose where and when your journey starts.</p>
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
                const timing = schedule(plans, current.guide?.mode, roads);
                return (
                  <section className="trip-day" key={day}>
                    <div className="section-top">
                      <h3>
                        Day {day + 1}{" "}
                        {dayCity(current, day) && "· " + city(dayCity(current, day)!).name}{" "}
                        <span>{display(date)}</span>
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
                        ＋ Add activity
                      </button>
                    </div>
                    {plans.length > 0 && (
                      <div className="day-stats">
                        <span>
                          {plans.length} {plans.length === 1 ? "plan" : "plans"}
                        </span>
                        <strong>{amount(plans.reduce((sum, plan) => sum + plan.cost, 0))}</strong>
                      </div>
                    )}
                    {timing.warnings.map((w, index) => (
                      <p key={index} className="warn">
                        {w}
                      </p>
                    ))}
                    <RoadCheck missing={timing.missing} />
                    {timing.journeys.length > 0 && (
                      <details className="my-3 text-sm">
                        <summary className="cursor-pointer font-semibold">
                          Travel and parking estimates{timing.routed > 0 && " · OSRM"}
                        </summary>
                        {timing.journeys.map((j, index) => (
                          <p key={index}>{j}</p>
                        ))}
                      </details>
                    )}
                    {!viewer && (
                      <DayReview
                        key={current.id + ":" + day + ":" + history.length}
                        trip={current}
                        save={update}
                        day={day}
                        edit={itemForm}
                        ai={aiEnabled}
                      />
                    )}
                    {!plans.length && <p className="empty">No plans yet</p>}
                    {plans.map((i) => (
                      <div
                        className="plan"
                        key={i.id}
                        draggable={!viewer && flexible(i)}
                        onDragStart={(e) =>
                          e.dataTransfer.setData("application/x-ayaale-plan", i.id)
                        }
                        onDragOver={(e) => {
                          if (flexible(i)) e.preventDefault();
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const source = plans.find(
                            (p) => p.id === e.dataTransfer.getData("application/x-ayaale-plan"),
                          );
                          if (!viewer && source)
                            swap({ trip: current, plans, save: update }, source, i);
                        }}
                      >
                        <div className="clock">
                          {i.time}
                          <small>
                            {i.type === "Flight"
                              ? "Departs"
                              : i.type === "Stay"
                                ? "Check-in"
                                : i.end && "– " + i.end}
                          </small>
                        </div>
                        <span className="symbol" aria-hidden>
                          {icons[i.type]}
                        </span>
                        <div className="plan-body">
                          <small>
                            {i.type}
                            {i.done ? " · Completed" : ""}
                            {i.confirmed ? " · Confirmed price" : " · Est."}
                            {groupConfirmed(i.id) && " · Group confirmed"}
                            {i.booked ? " · Booked" : ""}
                            {i.type !== "Stay" && i.until > day
                              ? " · Until " + display(dates[i.until])
                              : ""}
                          </small>
                          {viewer ? (
                            <strong>
                              {i.offerId && (
                                <HotelLogo logo={offers?.find((h) => h.id === i.offerId)?.logo} />
                              )}
                              {i.title}
                            </strong>
                          ) : (
                            <button
                              data-stay={i.type === "Stay" ? i.id : undefined}
                              onClick={() => itemForm(i)}
                            >
                              {i.offerId && (
                                <HotelLogo logo={offers?.find((h) => h.id === i.offerId)?.logo} />
                              )}
                              {i.title}
                            </button>
                          )}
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
                          {i.type === "Food" && i.area && restaurants[i.area] && !i.booked && (
                            <a
                              href={restaurants[i.area][1]}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Restaurant idea · {restaurants[i.area][0]} ↗
                            </a>
                          )}
                          {!viewer && !groupConfirmed(i.id) && (
                            <PlanTools
                              trip={current}
                              item={i}
                              plans={plans}
                              save={update}
                              edit={itemForm}
                            />
                          )}
                          <SavedOffer trip={current} item={i} offers={offers} now={offerNow} />
                        </div>
                        <div className="plan-cost">
                          {amount(i.cost)}
                          <button onClick={() => itemForm(i)} aria-label={"Edit " + i.title}>
                            Edit
                          </button>
                        </div>
                      </div>
                    ))}
                    {offerList(
                      open.find((s) => s.day === day),
                      false,
                      day,
                    )}
                  </section>
                );
              })}
            </section>
            <div className="packing-pane" data-active={panel === "Packing"}>
              <Packing
                key={current.id}
                bags={current.bags}
                save={(bags) => update({ ...current, bags })}
              />
            </div>
            <div className="trip-side">
              <section data-active={panel === "Budget"}>
                <div className="section-top">
                  <h2>Budget</h2>
                  <button onClick={() => tripForm(current)}>Edit</button>
                </div>
                <small>Planned cost · estimates and confirmed prices</small>
                <strong className="sum">{amount(total)}</strong>
                {current.budget > 0 && (
                  <>
                    <progress max={current.budget} value={Math.min(total, current.budget)} />
                    <p className={total > current.budget ? "warn" : ""}>
                      {amount(Math.abs(current.budget - total))}{" "}
                      {total > current.budget ? "over budget" : "unallocated"} of{" "}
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
              <section data-active={panel === "Hotels"}>
                <div className="section-top">
                  <h2>Hotels</h2>
                  <button
                    onClick={() =>
                      itemForm({
                        ...empty,
                        type: "Stay",
                        time: "14:00",
                        until: current.days > 1 ? 1 : 0,
                        end: current.days > 1 ? "11:00" : "18:00",
                      })
                    }
                  >
                    ＋ Hotel
                  </button>
                </div>
                {!hotels.length && <p>Add your hotel and check-in details.</p>}
                {hotels.map((i) => (
                  <div className="leg" key={i.id}>
                    {viewer ? (
                      <strong>
                        {i.offerId && (
                          <HotelLogo logo={offers?.find((h) => h.id === i.offerId)?.logo} />
                        )}
                        {i.title}
                      </strong>
                    ) : (
                      <button data-stay={i.id} onClick={() => itemForm(i)}>
                        {i.offerId && (
                          <HotelLogo logo={offers?.find((h) => h.id === i.offerId)?.logo} />
                        )}
                        {i.title}
                      </button>
                    )}
                    <HotelTimes item={i} start={current.start} />
                    <SavedOffer trip={current} item={i} offers={offers} now={offerNow} />
                    {offerList(
                      open.find((s) => s.item?.id === i.id),
                      true,
                    )}
                  </div>
                ))}
                {open.filter((s) => !s.item).map((s) => offerList(s, true))}
                <small>Times are local to each hotel.</small>
              </section>
              <section data-active={panel === "Notes"}>
                <div className="section-top">
                  <h2>Personal trip notes</h2>
                  <button onClick={() => tripForm(current)}>Edit</button>
                </div>
                {viewer ? (
                  <textarea
                    key={current.notes}
                    aria-label="Personal trip notes"
                    className="member-notes"
                    rows={5}
                    maxLength={2000}
                    defaultValue={current.notes}
                    placeholder="Only you can see these notes"
                    onBlur={(e) => {
                      if (e.target.value !== current.notes)
                        update({ ...current, notes: e.target.value });
                    }}
                  />
                ) : (
                  <p>{current.notes || "Add reminders, bookings and packing notes."}</p>
                )}
                {current.guide && (
                  <details>
                    <summary>Destination references</summary>
                    {current.guide.stops.map((id) => (
                      <p key={id}>
                        <a target="_blank" rel="noreferrer" href={city(id).source}>
                          {city(id).name} ↗
                        </a>
                      </p>
                    ))}
                  </details>
                )}
              </section>
            </div>
            {/* Beside the itinerary on wide screens, and below it on phones. */}
            <div className="route-slot" id="trip-route">
              <RouteMap
                key={current.id + ":" + (panel === "Itinerary" ? selectedDay : -1)}
                readOnly={viewer}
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
          </div>
        )}
        {(!selected || (current && blocked)) && (
          <div className="local-tools">
            <p>
              {account
                ? "Changes save automatically. Shared trips sync every 15 seconds."
                : "Saved in this browser only. Download a backup to move your trips to another device."}
            </p>
            <div className="trip-actions">
              <button disabled={!trips.length} onClick={backup}>
                Download backup
              </button>
              <button disabled={!ready} onClick={() => picker.current?.click()}>
                Import trips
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
                  setSelectedDay(undefined);
                } catch {
                  alert("Choose a valid Ayaale trips backup.");
                }
              }}
            />
          </div>
        )}
      </main>
      <dialog ref={modal} aria-labelledby="edit-title">
        <form
          key={mode}
          onSubmit={(e) => {
            e.preventDefault();
            if (mode === "trip") {
              if (draft.days < last || !valid(draft) || !draft.name.trim()) {
                alert("Check the trip dates and destination count.");
                return;
              }
              if (
                current &&
                draft.id === current.id &&
                (current.start !== draft.start || current.days !== draft.days) &&
                !confirm(
                  "This shifts itinerary dates or changes how destinations are allocated. Check every affected day, hotel and booking before travel. Continue?",
                )
              )
                return;
              if (!draft.id) track("Trip created");
              update({ ...draft, id: draft.id || crypto.randomUUID(), name: draft.name.trim() });
            } else {
              if (
                !current ||
                invalidTime ||
                !item.title.trim() ||
                (flight && (!item.from.trim() || !item.to.trim()))
              )
                return;
              const previous = current.items.find((x) => x.id === item.id);
              const conflicts = affectedDays.flatMap(({ day, warnings }) =>
                warnings.map((w) => "Day " + (day + 1) + " · " + w),
              );
              if (conflicts.length && !confirm(conflicts.join("\n") + "\nSave anyway?")) return;
              if (
                previous &&
                protectedItem(previous) &&
                !confirm("Save manual changes to this protected plan?")
              )
                return;
              if (
                previous &&
                (previous.day !== item.day || previous.until !== item.until) &&
                !confirm(
                  "This changes the schedule from day " +
                    (previous.day + 1) +
                    " to day " +
                    (item.day + 1) +
                    " and affects the route on those dates. Continue?",
                )
              )
                return;
              if (
                stay &&
                item.until > item.day &&
                current.items.some(
                  (x) =>
                    x.id !== item.id &&
                    x.type === "Stay" &&
                    x.until > x.day &&
                    x.day < item.until &&
                    x.until > item.day,
                )
              ) {
                alert("These nights already have a hotel. Adjust the existing stay first.");
                return;
              }
              if (
                item.offerId &&
                item.booked &&
                !current.items.find((x) => x.id === item.id)?.booked
              )
                track("Booking marked", item.offerId);
              update({
                ...current,
                items: [
                  ...current.items.filter((x) => x.id !== item.id),
                  {
                    ...item,
                    id: item.id || crypto.randomUUID(),
                    area: dayCity(current, item.day) ?? item.area,
                  },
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
                <DatePicker
                  label="Start date"
                  required
                  // A trip that has already started keeps its date.
                  min={
                    draft.id && draft.id === current?.id && current.start < today
                      ? current.start
                      : today
                  }
                  value={draft.start}
                  onChange={(iso) => setDraft({ ...draft, start: iso })}
                />
              </label>
              <label>
                End date
                <DatePicker
                  label="End date"
                  required
                  min={draft.start ? shift(draft.start, last - 1) : undefined}
                  max={draft.start ? shift(draft.start, 365) : undefined}
                  value={endDate}
                  onChange={(iso) => setDraft({ ...draft, days: distance(draft.start, iso) + 1 })}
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
                  disabled={groupConfirmed(item.id)}
                  value={item.type}
                  onChange={(e) => changeItem({ type: e.target.value as Item["type"] })}
                >
                  {categories
                    .filter((c) => c !== "Flight" || flight)
                    .map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                </select>
              </label>
              <label className="full">
                {flight ? "Airline or flight number" : stay ? "Hotel name" : "Title"}
                <input
                  required
                  pattern=".*\S.*"
                  readOnly={groupConfirmed(item.id)}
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
              {(!stay || item.to) && (
                <label>
                  {flight ? "Arrival airport" : "Destination"}
                  <input
                    list={flight ? "airports" : undefined}
                    required={flight}
                    value={item.to}
                    onChange={(e) => changeItem({ to: e.target.value, toPin: undefined })}
                  />
                </label>
              )}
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
              <label>
                Recorded spending (LKR)
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Not recorded"
                  value={item.spent ?? ""}
                  onChange={(e) =>
                    changeItem({
                      spent: e.target.value === "" ? undefined : Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className="booked">
                <input
                  type="checkbox"
                  checked={!!item.done}
                  onChange={(e) => changeItem({ done: e.target.checked })}
                />
                Completed
              </label>
              <label className="booked">
                <input
                  type="checkbox"
                  checked={!!item.confirmed}
                  onChange={(e) => changeItem({ confirmed: e.target.checked })}
                />
                Confirmed price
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
              <label className="booked">
                <input
                  type="checkbox"
                  disabled={groupConfirmed(item.id)}
                  checked={!!item.locked}
                  onChange={(e) => changeItem({ locked: e.target.checked })}
                />{" "}
                Lock during regeneration
              </label>
              {groupConfirmed(item.id) && (
                <small className="full">
                  Group confirmed. The organiser can reopen voting under Group → Votes to rename,
                  unlock or remove this activity.
                </small>
              )}
              <details className="full visit-details" key={item.id}>
                <summary className="cursor-pointer font-semibold">
                  {stay || flight ? "Address and contact" : "Travel time, closing time and contact"}
                </summary>
                <div>
                  <small className="full">
                    These details appear in offline copies and are visible to members of shared
                    trips.
                  </small>
                  <label>
                    Address
                    <input
                      maxLength={240}
                      value={item.address ?? ""}
                      onChange={(e) => changeItem({ address: e.target.value })}
                    />
                  </label>
                  <label>
                    Contact number
                    <input
                      type="tel"
                      maxLength={40}
                      value={item.phone ?? ""}
                      onChange={(e) => changeItem({ phone: e.target.value })}
                    />
                  </label>
                  {!stay && !flight && item.until === item.day && (
                    <>
                      <label>
                        Closing time (optional)
                        <input
                          type="time"
                          value={item.closes ?? ""}
                          onChange={(e) => changeItem({ closes: e.target.value })}
                        />
                      </label>
                      <label>
                        Parking (min)
                        <input
                          type="number"
                          min={0}
                          max={1440}
                          value={item.parking ?? ""}
                          onChange={(e) =>
                            changeItem({
                              parking: e.target.value === "" ? undefined : Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        Travel to stop (min)
                        <input
                          type="number"
                          min={0}
                          max={1440}
                          placeholder="Estimate from pins"
                          value={item.travel ?? ""}
                          onChange={(e) =>
                            changeItem({
                              travel: e.target.value === "" ? undefined : Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <small className="full">
                        Travel and parking happen before the start time. Leave travel blank to
                        estimate between pinned stops.
                      </small>
                    </>
                  )}
                </div>
              </details>
              <div className="full">
                <RoadCheck
                  onBusy={setCheckingRoads}
                  missing={affectedDays.flatMap((d) => d.missing)}
                />
                {affectedDays
                  .filter((d) => d.routed > 0)
                  .map((d) => (
                    <details key={d.day} className="my-2 text-sm">
                      <summary>Day {d.day + 1} · Road times applied</summary>
                      {d.journeys.map((j, k) => (
                        <p key={k}>{j}</p>
                      ))}
                    </details>
                  ))}
                {affectedDays.map((d) =>
                  d.warnings.map((w, k) => (
                    <small className="warn" key={d.day + "-" + k}>
                      Day {d.day + 1} · {w}
                    </small>
                  )),
                )}
              </div>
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
              {(mode === "trip" ? !shared && draft.id : item.id && !groupConfirmed(item.id)) && (
                <button type="button" className="warn" onClick={remove}>
                  Delete {mode === "trip" ? "trip" : "plan"}
                </button>
              )}
            </div>
            <button disabled={checkingRoads} className="primary">
              Save {mode === "trip" ? "trip" : "plan"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
