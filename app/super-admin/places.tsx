"use client";
import FetchPlace from "./fetch-place";
import { Coverage, PlaceImport } from "./place-tools";
import { todayInSriLanka, reviewState, matchesStatus, districtWarning } from "../map/place-review";
import { isMapSource } from "../map/visit";
import VisitorFields from "./visitor-fields";
import { filterPlaces } from "../map/place-filter";
import Explore from "../map/explore";
import dynamic from "next/dynamic";
import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { categories, inBounds, type Place } from "../map/place";
import { districts } from "../offer-locations";
import "../map/places.css";
const PlaceMap = dynamic(() => import("../map/map"), { ssr: false });
/** Whether the map fills the width, above the list, rather than sitting beside it. */
const stacked = (side: Element) => side.clientWidth > side.parentElement!.clientWidth * 0.9;
export default function Places() {
  const [items, set] = useState<Place[]>(),
    [draft, edit] = useState<Partial<Place>>(),
    [notice, tell] = useState(""),
    [busy, saving] = useState(false);
  const [query, search] = useState(""),
    [status, filter] = useState(""),
    [district, setDistrict] = useState(""),
    [town, setTown] = useState(""),
    [category, setCategory] = useState("");
  const [nearby, setNearby] = useState("");
  const [spot, setSpot] = useState<{ place: Place }>();
  const [picked, setPicked] = useState("");
  const board = useRef<HTMLDivElement>(null);
  const today = todayInSriLanka();
  function show(place: Place) {
    setPicked(place.id);
    setSpot({ place });
    // Where the map sits above the list instead of beside it, bring it into view.
    const side = board.current?.querySelector(".place-side");
    if (!side || !stacked(side)) return;
    // On small screens the menu stays along the top, over the page.
    const menu = document.querySelector<HTMLElement>(".sa-rail");
    const covered =
      menu &&
      menu.offsetWidth > window.innerWidth * 0.9 &&
      getComputedStyle(menu).position === "sticky"
        ? menu.offsetHeight
        : 0;
    window.scrollBy(0, side.getBoundingClientRect().top - covered - 10);
  }
  /** A pin chosen on the map also shows up in the list. */
  const pick = useCallback((id: string) => {
    setPicked(id);
    const side = board.current?.querySelector(".place-side");
    if (!id || !side || stacked(side)) return;
    document.getElementById("place-" + id)?.scrollIntoView({ block: "nearest" });
  }, []);
  function select(d: string, status: string) {
    search("");
    filter(status);
    setDistrict(d);
    setTown("");
    setCategory("");
  }
  const towns = [
    ...new Set(items?.filter((p) => !district || p.district === district).map((p) => p.town)),
  ].sort();
  const visible = filterPlaces(items ?? [], { q: query, district, town, category }).filter((p) =>
    matchesStatus(p, status, today),
  );
  const filtered = query || district || town || category || status;
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/places?manage=1", { signal: c.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        set(await r.json());
      })
      .catch(() => {
        if (!c.signal.aborted) tell("Could not load places. Refresh to retry.");
      });
    return () => c.abort();
  }, []);
  function open(p: Partial<Place>) {
    setNearby("");
    edit(p);
    setSpot(undefined);
    setPicked("");
    tell("");
    window.scrollTo(0, 0);
  }
  async function submit(form: HTMLFormElement) {
    saving(true);
    tell("");
    try {
      const r = await fetch("/api/places", { method: "POST", body: new FormData(form) });
      const value = await r.json();
      if (!r.ok) {
        setNearby(value.canConfirm ? value.duplicate : "");
        tell(value.error);
        return;
      }
      set((old) => [value, ...(old ?? []).filter((p) => p.id !== value.id)]);
      edit(undefined);
      tell(value.published ? "Place published." : "Saved privately.");
      window.scrollTo(0, 0);
    } catch {
      tell("Could not save. Try again.");
    } finally {
      saving(false);
    }
  }
  return (
    <div className="places-admin">
      {draft ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          <fieldset disabled={busy} className="place-form">
            <div>
              <h2>{draft.id ? "Edit place" : "Add a place"}</h2>
              {districtWarning(draft) && (
                <p className="district-warning">{districtWarning(draft)}</p>
              )}
              {draft.visit?.source && /^https?:\/\//i.test(draft.visit.source) && (
                <a href={draft.visit.source} target="_blank" rel="noreferrer">
                  {isMapSource(draft.visit.source)
                    ? "View map data (JSON)"
                    : "View visitor information"}{" "}
                  ↗
                </a>
              )}
              <input type="hidden" name="id" value={draft.id ?? ""} />
              <input type="hidden" name="revision" value={draft.revision ?? ""} />
              <div className="place-fields">
                <label>
                  Place name
                  <input required maxLength={100} name="name" defaultValue={draft.name} />
                </label>
                <label>
                  Category
                  <select name="category" required defaultValue={draft.category ?? ""}>
                    <option value="">Choose category</option>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  District
                  <select name="district" required defaultValue={draft.district ?? ""}>
                    <option value="">Choose district</option>
                    {districts.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Town or village
                  <input required maxLength={80} name="town" defaultValue={draft.town} />
                </label>
              </div>
              <FetchPlace />
              <label>
                Visitor guide
                <textarea
                  name="description"
                  rows={3}
                  maxLength={800}
                  defaultValue={draft.description}
                  placeholder="What to see, how to get there and tips for visitors"
                />
              </label>
              <label>
                Photo · JPEG, PNG or WebP up to 10 MB
                <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" />
              </label>
              {draft.photo && (
                <label className="place-check">
                  <input type="checkbox" name="removePhoto" />
                  Remove current photo
                </label>
              )}
              <VisitorFields place={draft} />
            </div>
            <div className="place-side">
              <Pin initial={draft} />
            </div>
            <div>
              <label className="place-check">
                <input type="checkbox" name="published" defaultChecked={draft.published} />
                Publish on the map and in the trip planner
              </label>
              <p>
                To publish, add a visitor guide, verify the entrance and record a source, last check
                and next review date.
              </p>
              <p role="alert">{notice}</p>
              {nearby && (
                <label className="place-check">
                  <input type="checkbox" name="distinct" value={nearby} />I checked the nearby pin
                  and this is a different place.
                </label>
              )}
              <div className="place-actions">
                <button className="place-save">{busy ? "Saving…" : "Save place"}</button>
                <button
                  type="button"
                  onClick={() => {
                    edit(undefined);
                    tell("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </fieldset>
        </form>
      ) : (
        <>
          <div className="place-actions">
            <a href="/map" target="_blank" rel="noreferrer">
              Public map ↗
            </a>
            <button className="place-save" disabled={!items} onClick={() => open({})}>
              + Add place
            </button>
          </div>
          <p role="status">{notice}</p>
          {items && (
            <>
              <Coverage items={items} today={today} select={select} />
              <PlaceImport
                added={(rows) => {
                  set((old) => [...rows, ...(old ?? [])]);
                  select("", "Draft");
                  tell("");
                }}
              />
              <div className="place-board" ref={board}>
                <div>
                  <div className="place-actions">
                    <h2 aria-live="polite">
                      Places ({visible.length} of {items.length})
                    </h2>
                    {filtered && (
                      <button type="button" onClick={() => select("", "")}>
                        Clear filters
                      </button>
                    )}
                  </div>
                  <div className="place-fields">
                    <label>
                      Find a place
                      <input
                        type="search"
                        value={query}
                        placeholder="Name, spelling, town or district"
                        onChange={(e) => search(e.target.value)}
                      />
                    </label>
                    <label>
                      Status
                      <select value={status} onChange={(e) => filter(e.target.value)}>
                        <option value="">All statuses</option>
                        {[
                          "Published",
                          "Draft",
                          "Verified",
                          "Ready to publish",
                          "Check district",
                          "Check entrance",
                          "Incomplete",
                          "Review due",
                        ].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      District
                      <select
                        value={district}
                        onChange={(e) => {
                          setDistrict(e.target.value);
                          setTown("");
                        }}
                      >
                        <option value="">All districts</option>
                        {districts.map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Town
                      <select value={town} onChange={(e) => setTown(e.target.value)}>
                        <option value="">All towns</option>
                        {towns.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Category
                      <select value={category} onChange={(e) => setCategory(e.target.value)}>
                        <option value="">All categories</option>
                        {categories.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
                <div className="place-side">
                  {visible.length ? (
                    <>
                      <p>Choose a place or pin to see it here. Only super admins can see drafts.</p>
                      <Explore items={visible} onEdit={open} spot={spot} onPick={pick} />
                    </>
                  ) : (
                    <p role="status">No places match these filters.</p>
                  )}
                </div>
                <ul className="place-list">
                  {visible.map((p) => (
                    <li
                      key={p.id}
                      id={"place-" + p.id}
                      className="place-item"
                      aria-current={picked === p.id || undefined}
                    >
                      <button type="button" onClick={() => show(p)}>
                        <strong>{p.name}</strong>
                        <small>
                          {p.town} · {p.district} District
                        </small>
                        <small>
                          {p.published ? "Published" : "Draft"} · {reviewState(p, today)}
                          {p.visit?.review ? " · Review " + p.visit.review : ""}
                        </small>
                        <span className="sr-only">Show on map</span>
                      </button>
                      <button type="button" className="place-edit" onClick={() => open(p)}>
                        Edit<span className="sr-only"> {p.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
function Pin({ initial }: { initial: Partial<Place> }) {
  const [lat, a] = useState(String(initial.lat ?? "")),
    [lng, b] = useState(String(initial.lng ?? ""));
  const drop = useCallback((x: number, y: number) => {
    a(String(x));
    b(String(y));
  }, []);
  const pins = useMemo(
    () =>
      inBounds(+lat, +lng) ? [{ lat: +lat, lng: +lng, id: "pin", name: "Selected location" }] : [],
    [lat, lng],
  );
  return (
    <>
      <p>Tap the visitor entrance on the map or enter its coordinates.</p>
      <PlaceMap items={pins} drop={drop} />
      <div className="place-fields">
        <label>
          Latitude
          <input
            required
            name="lat"
            type="number"
            min="5.8"
            max="10"
            step="any"
            value={lat}
            onChange={(e) => a(e.target.value)}
          />
        </label>
        <label>
          Longitude
          <input
            required
            name="lng"
            type="number"
            min="79.45"
            max="82"
            step="any"
            value={lng}
            onChange={(e) => b(e.target.value)}
          />
        </label>
      </div>
    </>
  );
}
