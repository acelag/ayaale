"use client";
import JourneyLoader from "../journey-loader";
import DatePicker from "../calendar/date-picker";
import HotelLogo from "../hotel-logo";
import { nextTrip, toImport } from "./home-model";
import { MoreMenu } from "./more-menu";
import { OpenTrip, SavedOffers, Samples, ToDo, TripCards, type Actions } from "./trip-home";
import YourAccount from "../account/your-account";
import { useTraveller } from "../saved";
import Group, { unread } from "./group";
import { captureInvite, Join, Members, type Manage } from "./members";
import type { Access, Snapshot } from "./members-model";
import { nobody } from "../traveller";
import { NewTrip } from "./wizard";
import { startDates, type StartDates } from "./start-dates";
import { RoadCheck, useRoadTimes } from "./road-check";
import { schedule } from "./schedule";
import { addItem } from "./additions";
import { PlanTools, flexible, swap } from "./day-tools";
import { tripHolidays, weekdayOf } from "./day-notes";
import TripWidget from "./trip-widget";
import DayIdeas from "./day-ideas";
import QuickAdd from "./quick-add";
import TripMemory from "./trip-memory";
import { PhotoProvider, PlanPhoto } from "./photos";
import { offerNote, placeOf } from "./offer-note";
import { showPlan, spotlight } from "./spotlight";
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
    <div className="route-panel">
      <JourneyLoader context="route" />
    </div>
  ),
});
const key = "ayaale.trips.v1";
/** Which trips from this browser each account has already taken in. */
const importedKey = (account: string) => "ayaale.trips.imported." + account;
function guestTrips(account: string, mine: Trip[]) {
  const local: Trip[] = JSON.parse(localStorage.getItem(key) || "[]");
  if (!Array.isArray(local) || !local.every(valid)) throw Error();
  const imported: unknown = JSON.parse(localStorage.getItem(importedKey(account)) || "[]");
  return toImport(local, mine, Array.isArray(imported) ? imported : []);
}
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
const tabs = ["Overview", "Itinerary", "Map", "Hotels", "Budget", "Packing", "Notes", "Group"];
/** On phones a trip that is under way opens on today. Otherwise every day shows. */
function openingDay(trip: Trip) {
  if (!window.matchMedia("(max-width: 900px)").matches) return -1;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" });
  const day = distance(trip.start, today);
  return day >= 0 && day < trip.days ? day : -1;
}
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
  const revision = useRef<string | null>(null);
  const pending = useRef(Promise.resolve());
  const [ready, setReady] = useState(!account);
  const [saving, setSaving] = useState(false);
  const traveller = useTraveller();
  // Whether their account is showing instead of their trips.
  const [atAccount, showAccount] = useState(false);
  const yours = atAccount && isTraveller && !!account;
  const [guest, setGuest] = useState<Trip[]>([]);
  const [history, remember] = useState<{ before: Trip; after: Trip }[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selected, select] = useState("");
  const [notice, setNotice] = useState("Loading trips…");
  const [draft, setDraft] = useState<Trip>(blank);
  const [item, setItem] = useState<Item>(empty);
  const [mode, setMode] = useState<"trip" | "item">("trip");
  const modal = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  // Undefined until a tab is picked. A trip that was opened starts on its plans.
  const [pickedPanel, setPanel] = useState<string>();
  const panel = pickedPanel ?? (selected ? "Itinerary" : "Overview");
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
  // Groups only help once there are several trips to look through.
  const sorting = trips.length >= 5;
  const shown = sorting ? group : "All";
  const listed = trips.filter(
    (t) =>
      shown === "All" ||
      status(t) === shown ||
      (shown === "Shared with me" && t.id.startsWith("shared:")),
  );
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" });
  // The next trip is there to look into, unless another was opened.
  const current = selected
    ? trips.find((t) => t.id === selected)
    : shown === "All"
      ? nextTrip(trips, today)
      : undefined;
  const team = current && access.find((a) => a.trip === current.id);
  const shared = team && team.role !== "Owner" ? team : undefined;
  const viewer = shared?.role === "Viewer";
  const over = !!current && shift(current.start, current.days - 1) < today;
  // The day something is being added to, while that is open.
  const [adding, setAdding] = useState<number>();
  // The plan just added, which says so and can be taken back.
  const [fresh, setFresh] = useState("");
  useEffect(() => {
    if (fresh)
      document.querySelector("[data-fresh]")?.scrollIntoView({
        block: "center",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
  }, [fresh]);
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
  }, [current?.id, selectedDay, panel]);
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
      setPanel(undefined);
      setMapOpen(undefined);
      showAccount(window.location.hash === "#account");
      select(new URLSearchParams(window.location.hash.slice(1)).get("trip") ?? "");
      setSelectedDay(undefined);
      if (modal.current?.open) modal.current.close();
    }
    // Site links to this page don't reload it, so close the open trip and show the list or the account.
    function showList(e: MouseEvent) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element).closest('a[href="/trips"], a[href="/trips#account"]');
      if (!link) return;
      showAccount(link.getAttribute("href") === "/trips#account");
      setPanel(undefined);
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
  /** Puts the open trip in the address, so a refresh or the Back button finds it. */
  function address(id: string, replace: boolean) {
    const hash = id ? "#" + new URLSearchParams({ trip: id }) : "";
    const url = window.location.pathname + window.location.search + hash;
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  }
  /** Shows a part of the trip in view, and keeps that trip open whatever its dates become. */
  function look(name: string) {
    if (current && !selected) {
      address(current.id, false);
      select(current.id);
    }
    setPanel(name);
    if (name === "Map") setMapOpen(true);
  }
  function openTrip(id: string, replace = false) {
    address(id, replace);
    showAccount(false);
    setPanel(undefined);
    setMapOpen(undefined);
    groupBy("All");
    setDeleted(undefined);
    select(id);
    setSelectedDay(undefined);
    // Waits for the trip to be in place.
    requestAnimationFrame(() => {
      const trip = id && document.getElementById("open-trip");
      if (trip) trip.scrollIntoView({ block: "start" });
      else window.scrollTo(0, 0);
    });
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
            setGuest(guestTrips(account, data.plans));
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
    if (current?.id !== t.id) openTrip(t.id);
    else if (!selected) look(panel);
  }
  function tripForm(t: Trip) {
    setDraft(t);
    setMode("trip");
    modal.current?.showModal();
  }
  function itemForm(i: Item) {
    setFresh("");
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
  function addPlan(plan: Item) {
    if (!current) return;
    try {
      update(addItem(current, plan));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Could not add this. Try another day.");
      return;
    }
    if (plan.offerId) track("Trip offer saved", plan.offerId);
    setFresh(plan.id);
    if (panel !== "Itinerary") look("Itinerary");
    if (selectedDay >= 0) setSelectedDay(plan.day);
  }
  function changeItem(p: Partial<Item>) {
    setItem({ ...item, ...p });
  }
  function removeTrip(id: string) {
    const group = access.find((a) => a.trip === id);
    if (
      (group && group.role !== "Owner") ||
      !confirm(
        group?.members?.length
          ? "Delete this shared trip for everyone, including personal packing lists and notes? This cannot be undone."
          : group
            ? "Delete this trip, its plans, invitations and group details? This cannot be undone."
            : "Delete this trip and all its plans?",
      )
    )
      return false;
    save(trips.filter((x) => x.id !== id));
    if (current?.id === id) openTrip("", true);
    // The server also drops a trip's members and votes, so a group trip can't be put back whole.
    const index = trips.findIndex((x) => x.id === id);
    if (!group && index >= 0) setDeleted({ trip: trips[index], index });
    return true;
  }
  function remove() {
    if (mode === "trip") {
      if (!removeTrip(draft.id)) return;
    } else {
      if (
        !confirm(
          item.booked || item.locked
            ? "Remove this plan? It is booked, or you chose to keep it."
            : "Remove this item?",
        )
      )
        return;
      if (current) update({ ...current, items: current.items.filter((x) => x.id !== item.id) });
    }
    modal.current?.close();
  }
  /** Opens the form for a new trip like this one, with nothing booked or spent. */
  function copyTrip(t: Trip, name = t.name + " copy") {
    tripForm({
      ...t,
      id: "",
      sample: false,
      name,
      draft: true,
      revisions: [],
      items: t.items.map((i) => ({
        ...i,
        spent: undefined,
        done: false,
        booked: false,
        confirmed: false,
      })),
    });
  }
  /** The same trip on dates still to be chosen. */
  function planAgain(t: Trip) {
    copyTrip({ ...t, start: "", home: t.home }, t.name);
  }
  function actionsFor(t: Trip): Actions {
    const role = access.find((a) => a.trip === t.id)?.role;
    const mine = (!role || role === "Owner") && !t.id.startsWith("shared:");
    return {
      open: () => openTrip(t.id),
      copy: copyTrip,
      ...(mine &&
        ready &&
        !blocked && {
          rename: (trip, name) => {
            const renamed = { ...trip, name };
            if (valid(renamed))
              save(
                trips.map((x) => (x.id === trip.id ? renamed : x)),
                renamed,
              );
          },
          remove: (trip) => removeTrip(trip.id),
        }),
    };
  }
  function importGuest() {
    if (!account) return;
    try {
      const fresh = guestTrips(account, trips);
      if (
        !fresh.length ||
        !confirm(
          "Copy " +
            (fresh.length === 1 ? "this trip" : "these " + fresh.length + " trips") +
            " into your account? Only import your own plans.",
        )
      )
        return;
      save([...fresh.map((t) => ({ ...t, id: crypto.randomUUID() })), ...trips]);
      // Remembered once they are safely in the account, so they aren't offered again.
      void pending.current.then(() => {
        if (saveFailed.current) return;
        const ids = (JSON.parse(localStorage.getItem(key) || "[]") as Trip[]).map((t) => t.id);
        localStorage.setItem(importedKey(account), JSON.stringify(ids));
        setGuest([]);
      });
    } catch {
      setNotice("Could not read browser trips.");
    }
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
  const open = current && !viewer ? openStays(current, today) : [];
  const [offers, setOffers] = useState<Hotel[]>();
  const [offerNow, tick] = useState(() => Date.now());
  const wantsOffers = !!current && panel !== "Overview";
  useEffect(() => {
    if (!wantsOffers) return;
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
  }, [wantsOffers]);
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
    <PhotoProvider trips={trips}>
      <div className="trips">
        <main>
          <PageView page="Trips" />
          {invite && (
            <Join
              key={invite}
              token={invite}
              account={account}
              name={traveller?.name ?? ""}
              busy={!ready || saving}
              manage={manage}
              dismiss={dismiss}
            />
          )}
          <div className="trips-top">
            {isTraveller && (
              <div className="mt-8">
                <p className="text-2xl font-semibold tracking-tight text-[#14624f]">
                  {ready && trips.length > 0 ? "Welcome back" : "Welcome"}
                  {traveller?.name && ", " + traveller.name}!
                </p>
                <p className="mt-1">
                  {ready && trips.length > 0
                    ? "Pick up where you left off or start planning your next adventure."
                    : "Where in Sri Lanka would you like to go? Start a new trip or look at a sample plan."}
                </p>
                {traveller && !yours && !traveller.home && !traveller.people && (
                  <p className="mt-1">
                    <Link
                      className="inline-block py-2 font-semibold text-[#14624f] underline"
                      href="/trips#account"
                    >
                      {traveller.name
                        ? "Add how you usually travel"
                        : "Add your name and how you usually travel"}
                    </Link>
                  </p>
                )}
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
            {account && guest.length > 0 && ready && (
              <button className="my-4" onClick={importGuest}>
                {guest.length === 1
                  ? "Import the trip you made before signing in"
                  : "Import " + guest.length + " trips you made before signing in"}
              </button>
            )}
            <div className="trip-tools">
              {isTraveller && account ? (
                <nav className="trip-views" aria-label="My trips and account">
                  <h1>
                    <Link href="/trips" aria-current={yours ? undefined : "page"}>
                      My trips{trips.length > 0 && " (" + trips.length + ")"}
                    </Link>
                  </h1>
                  <Link href="/trips#account" aria-current={yours ? "page" : undefined}>
                    Your account
                  </Link>
                </nav>
              ) : (
                <h1 className="trip-list-heading">
                  My trips{trips.length > 0 && " (" + trips.length + ")"}
                </h1>
              )}
              <NewTrip
                key={links}
                dates={linkedDates}
                closed={() => setLinkedDates(undefined)}
                ready={ready}
                ai={aiEnabled}
                usual={traveller ?? nobody}
                create={(trip) => {
                  setLinkedDates(undefined);
                  track("Trip created");
                  update(trip);
                }}
              />
            </div>
            {!yours && deleted && !blocked && (
              <p className="trip-deleted" role="status">
                “{deleted.trip.name}” deleted. <button onClick={restore}>Undo</button>
              </p>
            )}
            {!yours && sorting && (
              <div className="lk-filter" role="group" aria-label="Trip status">
                {[
                  "All",
                  "Draft",
                  "Upcoming",
                  "Ongoing",
                  "Completed",
                  ...(access.some((a) => a.role !== "Owner") ? ["Shared with me"] : []),
                ].map((x) => (
                  <button key={x} aria-pressed={shown === x} onClick={() => groupBy(x)}>
                    {x}
                  </button>
                ))}
              </div>
            )}
            {!yours && !!trips.length && !listed.length && <p>No trips in this group.</p>}
          </div>
          {notice === "Loading trips…" ? <JourneyLoader context="trips" /> : notice && <p role="alert">{notice}</p>}
          {/* Kept in place, so coming back finds the trip as it was left. */}
          <div hidden={yours}>
            {!current && !notice && (!!selected || (!trips.length && !ready)) && (
              <p>
                {selected
                  ? "This trip is unavailable in this browser or account."
                  : "Loading your trips…"}
              </p>
            )}
            {current && (
              <OpenTrip
                trip={current}
                today={today}
                label={
                  status(current) +
                  (shared
                    ? " · Shared with me · " + shared.role
                    : current.sample
                      ? " · Sample"
                      : "")
                }
                actions={
                  <TripActions
                    key={current.id}
                    trip={current}
                    shared={!!shared}
                    save={update}
                    edit={viewer ? undefined : () => tripForm(current)}
                    duplicate={() => copyTrip(current)}
                    remove={
                      shared || !ready || blocked ? undefined : () => void removeTrip(current.id)
                    }
                    print={() => {
                      setSelectedDay(-1);
                      requestAnimationFrame(() => window.print());
                    }}
                  />
                }
                tabs={
                  <div className="planner-tabs" role="group" aria-label="Trip sections">
                    {tabs.map((name) => (
                      <button
                        key={name}
                        aria-pressed={panel === name}
                        onClick={(e) => {
                          look(name);
                          e.currentTarget.scrollIntoView?.({ block: "nearest", inline: "nearest" });
                        }}
                      >
                        {name}
                        {name === "Group" && unread(team, account) > 0 && (
                          <span aria-label="Unread updates">{unread(team, account)}</span>
                        )}
                        {name === "Hotels" && hotels.length > 0 && <span>{hotels.length}</span>}
                      </button>
                    ))}
                  </div>
                }
              >
                <div className="workspace" data-viewer={viewer} data-panel={panel}>
                  {history.at(-1)?.after === current && (
                    <button className="trip-undo" onClick={undo}>
                      ↶ Undo last change
                    </button>
                  )}
                  <section className="trip-overview" data-active={panel === "Overview"}>
                    {!viewer && <ToDo trip={current} today={today} />}
                    <div>
                      {current.guide && (
                        <p className="lk-path">
                          {city(current.guide.origin).name} →{" "}
                          {current.guide.stops.map((id) => city(id).name).join(" → ")} ·{" "}
                          {current.guide.mode} · {current.guide.party}
                        </p>
                      )}
                      <Overview trip={current} />
                      {current.sample && (
                        <small className="sample-note">
                          Sample hotels are fictional. Pins show approximate areas. Times and prices
                          are estimates. Nothing is booked.
                        </small>
                      )}
                    </div>
                  </section>
                  <section data-active={panel === "Group"} className="group-pane">
                    <Members
                      key={"members-" + current.id}
                      account={account}
                      access={team}
                      trip={current.id}
                      busy={saving || blocked}
                      manage={manage}
                    />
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
                        className={over ? undefined : "primary"}
                        onClick={() => setAdding(Math.max(0, selectedDay))}
                      >
                        {over ? "＋ Add something you did" : "＋ Add plan"}
                      </button>
                    </div>
                    {over && <TripMemory trip={current} again={() => planAgain(current)} />}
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
                          <small>
                            {weekdayOf(date)} {display(date).slice(0, -5)}
                            {tripHolidays(current, day).map((h) => (
                              <i
                                key={h.name}
                                className={h.poya ? "moon" : ""}
                                role="img"
                                aria-label={h.name}
                                title={h.name}
                              />
                            ))}
                          </small>
                        </button>
                      ))}
                    </div>
                    {!viewer && selectedDay <= 0 && (!over || current.home) && (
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
                        <section className="trip-day" key={day} data-trip-day={day}>
                          <div className="section-top">
                            <h3>
                              Day {day + 1}{" "}
                              {dayCity(current, day) && "· " + city(dayCity(current, day)!).name}{" "}
                              <span>
                                {weekdayOf(date)} {display(date)}
                              </span>
                            </h3>
                            <button
                              aria-label={"Add plan to day " + (day + 1)}
                              onClick={() => setAdding(day)}
                            >
                              ＋ Add
                            </button>
                          </div>
                          {tripHolidays(current, day).map((h) => (
                            <p key={h.name} className={"day-holiday" + (h.poya ? " moon" : "")}>
                              <i className={h.poya ? "moon" : ""} />
                              <span>
                                <b>{h.name}.</b> {h.advice}
                              </span>
                            </p>
                          ))}
                          {plans.length > 0 && (
                            <div className="day-stats">
                              <span>
                                {plans.length} {plans.length === 1 ? "plan" : "plans"}
                              </span>
                              {plans.filter((plan) => plan.cost).length > 1 && (
                                <strong>
                                  {amount(plans.reduce((sum, plan) => sum + plan.cost, 0))} in all
                                </strong>
                              )}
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
                                Travel and parking times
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
                          {plans.map((i) => {
                            const note = offerNote(i);
                            return (
                              <div
                                className="plan"
                                key={i.id}
                                data-fresh={fresh === i.id || undefined}
                                data-plan={i.id}
                                onPointerEnter={() => spotlight.show(i.id)}
                                onPointerLeave={() => spotlight.show("")}
                                onFocus={() => spotlight.show(i.id)}
                                onBlur={() => spotlight.show("")}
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
                                    (p) =>
                                      p.id === e.dataTransfer.getData("application/x-ayaale-plan"),
                                  );
                                  if (!viewer && source)
                                    swap({ trip: current, plans, save: update }, source, i);
                                }}
                              >
                                {fresh === i.id && !viewer && (
                                  <div className="plan-added" role="status">
                                    <span>Added. Change anything you like.</span>
                                    {history.at(-1)?.after === current && (
                                      <button onClick={undo}>Undo</button>
                                    )}
                                    <button onClick={() => itemForm(i)}>Edit details</button>
                                  </div>
                                )}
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
                                <PlanPhoto item={i}>{icons[i.type]}</PlanPhoto>
                                <div className="plan-body">
                                  <small>
                                    {i.type}
                                    {i.done ? " · Completed" : ""}
                                    {groupConfirmed(i.id) && " · Group confirmed"}
                                    {i.booked ? " · Booked" : ""}
                                    {i.type !== "Stay" && i.until > day
                                      ? " · Until " + display(dates[i.until])
                                      : ""}
                                  </small>
                                  {viewer ? (
                                    <strong>
                                      {i.offerId && (
                                        <HotelLogo
                                          logo={offers?.find((h) => h.id === i.offerId)?.logo}
                                        />
                                      )}
                                      {i.title}
                                    </strong>
                                  ) : (
                                    <button
                                      data-stay={i.type === "Stay" ? i.id : undefined}
                                      onClick={() => itemForm(i)}
                                    >
                                      {i.offerId && (
                                        <HotelLogo
                                          logo={offers?.find((h) => h.id === i.offerId)?.logo}
                                        />
                                      )}
                                      {i.title}
                                    </button>
                                  )}
                                  {i.type === "Flight" ? (
                                    <FlightTimes item={i} start={current.start} />
                                  ) : i.type === "Stay" ? (
                                    <HotelTimes item={i} start={current.start} />
                                  ) : (
                                    <p>{i.to ? i.from + " → " + i.to : placeOf(i)}</p>
                                  )}
                                  {note.labels.length > 0 && (
                                    <ul className="plan-labels" aria-label="Offer terms">
                                      {[...note.labels, i.booked ? "Booked" : "Not booked"].map(
                                        (label) => (
                                          <li key={label}>{label}</li>
                                        ),
                                      )}
                                    </ul>
                                  )}
                                  {note.rest && <p>{note.rest}</p>}
                                  {i.type === "Food" &&
                                    i.area &&
                                    restaurants[i.area] &&
                                    !i.booked && (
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
                                  <SavedOffer
                                    trip={current}
                                    item={i}
                                    offers={offers}
                                    now={offerNow}
                                    labelled={note.labels.length > 0}
                                  />
                                </div>
                                <div className="plan-cost">
                                  {i.cost || i.confirmed ? (
                                    <span>
                                      {amount(i.cost)}
                                      <small>
                                        {i.confirmed ? "Confirmed price" : "Estimated price"}
                                      </small>
                                    </span>
                                  ) : (
                                    <small>No cost yet</small>
                                  )}
                                  <button
                                    onClick={() => itemForm(i)}
                                    aria-label={"Edit " + i.title}
                                  >
                                    Edit
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                          {!viewer &&
                            date >= today &&
                            plans.filter((i) => ["Activity", "Other"].includes(i.type)).length <
                              (selectedDay === -1 ? 2 : 3) && (
                              <DayIdeas trip={current} day={day} add={addPlan} />
                            )}
                          {offerList(
                            open.find((s) => s.day === day),
                            false,
                            day,
                          )}
                        </section>
                      );
                    })}
                  </section>
                  {panel === "Itinerary" && !yours && (
                    <TripWidget
                      key={current.id}
                      trip={current}
                      today={today}
                      selected={selectedDay}
                      select={setSelectedDay}
                      changeDates={viewer ? undefined : () => tripForm(current)}
                    />
                  )}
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
                  {/* Also beside the plans and hotels on wide screens. Phones only have room in its own tab. */}
                  {["Map", "Itinerary", "Hotels"].includes(panel) && (
                    <div className="route-slot">
                      <RouteMap
                        onStop={showPlan}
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
                              i.id === id
                                ? { ...i, [field === "from" ? "fromPin" : "toPin"]: point }
                                : i,
                            ),
                          })
                        }
                      />
                    </div>
                  )}
                </div>
              </OpenTrip>
            )}
            <TripCards
              trips={listed.filter((t) => t !== current)}
              today={today}
              title={current && "Other trips"}
              actionsFor={actionsFor}
              role={(t) =>
                t.id.startsWith("shared:") ? access.find((a) => a.trip === t.id)?.role : undefined
              }
            >
              {shown === "All" && ready && !blocked && (
                <SavedOffers
                  trips={trips.filter(
                    (t) => access.find((a) => a.trip === t.id)?.role !== "Viewer",
                  )}
                  today={today}
                  add={(t) => {
                    update(t);
                    // Shows where the offer went.
                    if (current?.id === t.id) look("Itinerary");
                  }}
                />
              )}
            </TripCards>
            {ready && !notice && shown === "All" && (
              <Samples
                key={String(!trips.length)}
                first={!trips.length}
                taken={trips.map((t) => t.name)}
                use={update}
              />
            )}
            <div className="local-tools">
              <p>
                {account
                  ? "Changes save automatically. Shared trips sync every 15 seconds."
                  : "Saved in this browser only. Download a backup to move your trips to another device."}
              </p>
              {blocked ? (
                // The only way to keep these changes, so it must be easy to find.
                <button className="primary" onClick={backup}>
                  Download backup
                </button>
              ) : (
                <MoreMenu label="Backup and import">
                  <button disabled={!trips.length} onClick={backup}>
                    Download backup
                  </button>
                  <button disabled={!ready} onClick={() => picker.current?.click()}>
                    Import trips
                  </button>
                </MoreMenu>
              )}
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
          </div>
          {isTraveller && account && <YourAccount account={account} shown={yours} />}
        </main>
        {adding !== undefined && current && !viewer && (
          <QuickAdd
            trip={current}
            day={Math.min(adding, current.days - 1)}
            offers={offers ?? []}
            now={offerNow}
            add={addPlan}
            details={(plan) => itemForm({ ...empty, ...plan })}
            close={() => setAdding(undefined)}
          />
        )}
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
                  Keep this if the day is planned again
                </label>
                {groupConfirmed(item.id) && (
                  <small className="full">
                    Group confirmed. The organiser can reopen voting under Group → Votes to rename,
                    unlock or remove this activity.
                  </small>
                )}
                <details className="full visit-details" key={item.id}>
                  <summary className="cursor-pointer font-semibold">
                    {stay || flight
                      ? "Address and contact"
                      : "Travel time, closing time and contact"}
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
    </PhotoProvider>
  );
}
