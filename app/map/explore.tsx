"use client";
import HotelLogo from "../hotel-logo";
import { offerLine } from "../offer-sold";
import VisitorInfo from "./visitor-info";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { openedFromList, rememberList } from "../last-list";
import { mapAddress, mapModes, readMap, type MapMode, type View } from "./address";
import { useOffers } from "../use-offers";
import AboutPrice from "../about-price";
import { price, unit, money, validity, offerPath, type Hotel } from "../card";
import { individualPins, offerPins } from "./offer-pins";
import { distanceLabel, nearbyKm, nearbyOffers, type Nearby } from "./nearby";
import type { Place } from "./place";
import SearchBox from "./search-box";
import type { Result } from "./search";
import AddToTrip from "./add-to-trip";
import type { Addition } from "../trips/additions";
import "./places.css";
const PlaceMap = dynamic(() => import("./map"), {
  ssr: false,
  loading: () => <div className="place-map">Loading map…</div>,
});
export default function Explore({
  items,
  account,
  onEdit,
  spot,
  onPick,
}: {
  items: Place[];
  account?: string;
  onEdit?: (place: Place) => void;
  /** A place to show, such as one chosen in a list. A new object shows it again. */
  spot?: { place: Place };
  /** Told which pin is open, or "" when none is. Must not change between renders. */
  onPick?: (id: string) => void;
}) {
  const Wrapper = onEdit ? "section" : "main";
  const params = useSearchParams();
  const [opening] = useState(() => (onEdit ? undefined : readMap(params)));
  const [active, setActive] = useState(opening?.pin ?? "");
  const choose = useCallback(
    (id: string) => {
      setActive(id);
      onPick?.(id);
    },
    [onPick],
  );
  // A map taken away has no open pin.
  useEffect(() => () => onPick?.(""), [onPick]);
  const [mode, setMode] = useState<MapMode>(opening?.mode ?? "Places");
  // Unset until the visitor moves the map, so the usual view still suits any screen.
  const [view, setView] = useState<View | undefined>(opening?.view);
  const isPublic = !onEdit;
  useEffect(() => {
    if (!isPublic || window.location.pathname !== "/map") return;
    const address = mapAddress(mode, active, view);
    if (address === window.location.pathname + window.location.search) return;
    try {
      window.history.replaceState(null, "", address);
    } catch {
      // Some browsers limit how often this can change. The next move catches up.
    }
  }, [isPublic, mode, active, view]);
  const [focus, setFocus] = useState<View>();
  const [lastSpot, setLastSpot] = useState(spot);
  if (spot !== lastSpot) {
    setLastSpot(spot);
    if (spot) {
      setMode("Places");
      setActive(spot.place.id);
      setFocus({ lat: spot.place.lat, lng: spot.place.lng, zoom: 12 });
    }
  }
  const [adding, add] = useState<Addition>();
  const { hotels, now, error } = useOffers();
  const expired = hotels?.filter((h) => h.expires <= now).length ?? 0;
  const current = useMemo(
    () => [...(hotels ?? [])].sort((a, b) => a.expires - b.expires).slice(expired),
    [hotels, expired],
  );
  const venues = useMemo(
    () => offerPins(current.filter((h) => mode === "Offers" || (h.kind ?? "Stays") === mode)),
    [current, mode],
  );
  // Cheapest first, so the lowest price leads where offers share a spot on the map.
  const live = useMemo(
    () => individualPins(venues).sort((a, b) => price(a.deals[0]) - price(b.deals[0])),
    [venues],
  );
  const everyPin = useMemo(() => offerPins(current), [current]);
  function find(result: Result) {
    if (result.kind === "Place") setMode("Places");
    if (result.kind === "Venue") setMode("Offers");
    choose(result.pin ?? "");
    // A new object each time, so searching the same place again moves the map back.
    setFocus({ ...result });
  }
  const pins = mode === "Places" ? items : live;
  const group = live.find((g) => g.id === active) ?? venues.find((g) => g.id === active);
  const activePin = live.find((pin) => pin.groupId === active)?.id ?? active;
  const samePoint =
    group && group.deals.length === 1
      ? live.filter((pin) => pin.lat === group.lat && pin.lng === group.lng)
      : [];
  const selected = items.find((place) => place.id === active);
  const nearby = useMemo(
    () => (selected && hotels && !onEdit ? nearbyOffers(selected, current) : null),
    [selected, hotels, onEdit, current],
  );
  const nearbyList = useRef<HTMLElement>(null);
  return (
    <>
      <Wrapper
        className={"destinations" + (group || selected ? " pin-open" : "")}
        aria-label="Interactive map of Sri Lanka"
        onKeyDown={(event) => {
          if (event.key === "Escape") choose("");
        }}
      >
        <div className="map-modes" role="group" aria-label="Show on map">
          {mapModes.map((m) => (
            <button
              type="button"
              key={m}
              aria-pressed={mode === m}
              onClick={() => {
                choose("");
                setMode(m);
              }}
            >
              {m}
            </button>
          ))}
        </div>
        {!onEdit && <SearchBox places={items} pins={everyPin} pick={find} />}
        {mode !== "Places" && (error || !live.length) && (
          <p className="map-message" role="status">
            {error || (hotels ? "No active offers to map" : "Loading offers…")}
          </p>
        )}
        <PlaceMap
          fitKey={
            onEdit && mode === "Places"
              ? items.map((p) => p.id).join(",")
              : mode + (mode !== "Places" && hotels ? "-ready" : "")
          }
          items={pins}
          focus={focus}
          start={opening?.view}
          moved={setView}
          sheet={isPublic}
          active={activePin}
          choose={choose}
        >
          {group && (
            <aside
              className="place-detail location-card offer-detail"
              key={group.id}
              tabIndex={-1}
              aria-label={group.name}
            >
              <div className="location-heading">
                <h2>{group.area}</h2>
                <button type="button" aria-label="Close offer details" onClick={() => choose("")}>
                  ×
                </button>
              </div>
              <div className="location-body">
                <small>
                  {group.exact
                    ? "Location provided by the venue"
                    : "Approximate area · Confirm the venue with the hotel"}
                </small>
                {samePoint.length > 1 && (
                  <label className="block my-2 text-sm font-semibold">
                    Offers at this location
                    <select
                      className="block mt-1 w-full rounded-lg border p-2"
                      value={activePin}
                      onChange={(event) => choose(event.target.value)}
                    >
                      {samePoint.map((pin) => (
                        <option key={pin.id} value={pin.id}>
                          {pin.label} · {pin.deals[0].name} · {pin.deals[0].room}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {group.deals.map((h) => (
                  <Deal key={h.id} h={h} now={now} add={onEdit ? undefined : add} />
                ))}
              </div>
            </aside>
          )}
          {selected && (
            <aside
              className="place-detail location-card"
              key={selected.id}
              tabIndex={-1}
              aria-label={selected.name}
            >
              <div className="location-heading">
                <div>
                  {onEdit && (
                    <span className={selected.published ? "is-live" : ""}>
                      {selected.published ? "Published" : "Draft"}
                    </span>
                  )}
                  {selected.category}
                </div>
                <button type="button" aria-label="Close place details" onClick={() => choose("")}>
                  ×
                </button>
              </div>
              <div className="location-body">
                {(selected.photo || starterPhotos.has(selected.id)) && <Photo place={selected} />}
                <h2>{selected.name}</h2>
                <div className="location-town">
                  {selected.town} · {selected.district} District
                </div>
                {!!nearby?.length && (
                  <div className="place-quick">
                    <button
                      type="button"
                      onClick={() => {
                        const list = nearbyList.current;
                        const panel = list?.parentElement;
                        if (!list || !panel) return;
                        // Scroll the pop-up only. scrollIntoView would move the page too.
                        panel.scrollTop +=
                          list.getBoundingClientRect().top - panel.getBoundingClientRect().top;
                        list.focus({ preventScroll: true });
                      }}
                    >
                      {nearby.length} nearby {nearby.length === 1 ? "offer" : "offers"} ↓
                    </button>
                  </div>
                )}
                {selected.description && <p>{selected.description}</p>}
                <VisitorInfo visit={selected.visit} />
                <small>
                  {selected.visit?.entrance
                    ? "Visitor entrance"
                    : "Approximate pin. Check local access before visiting."}
                </small>
                {nearby && (
                  <NearbyOffers
                    ref={nearbyList}
                    place={selected}
                    nearby={nearby}
                    now={now}
                    add={add}
                  />
                )}
              </div>
              <div className="location-actions">
                {onEdit ? (
                  <button
                    className="place-save admin-edit-pin"
                    type="button"
                    onClick={() => onEdit(selected)}
                  >
                    Edit place
                  </button>
                ) : (
                  <button type="button" onClick={() => add({ place: selected })}>
                    Add to trip
                  </button>
                )}
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}`}
                >
                  Get directions ↗
                </a>
              </div>
            </aside>
          )}
        </PlaceMap>
      </Wrapper>
      {/* Outside the map, so keys pressed in the dialog never reach it. */}
      {adding && <AddToTrip addition={adding} account={account} close={() => add(undefined)} />}
    </>
  );
}
function Deal({
  h,
  now,
  distance,
  add,
}: {
  h: Hotel;
  now: number;
  distance?: string;
  add?: (addition: Addition) => void;
}) {
  return (
    <>
      <Link
        href={offerPath(h)}
        prefetch={false}
        onNavigate={() => {
          if (!add) return;
          rememberList(window.location.pathname + window.location.search);
          openedFromList(h.id);
        }}
      >
        <span
          className="deal-thumb"
          style={{ backgroundImage: "url(" + JSON.stringify(h.image) + ")" }}
        />
        <span>
          {h.kind ?? "Stays"}
          {h.sample ? " · Sample" : h.test ? " · Test" : ""} · {h.city}
          <strong>
            <HotelLogo logo={h.logo} size={24} />
            {h.name}
          </strong>
          <span className="deal-line">{offerLine(h)}</span>
          <b>
            LKR {money(price(h))} / {unit(h)} · {h.discount}% off
          </b>
          <AboutPrice lkr={price(h)} />
          {distance && <span className="deal-distance">{distance}</span>}
          <time>{validity(h.expires, now, h.kind)}</time>
        </span>
      </Link>
      {add && (
        <button
          type="button"
          className="deal-add"
          aria-label={"Add " + h.name.trim() + " to trip"}
          onClick={() => add({ offer: h })}
        >
          Add to trip
        </button>
      )}
    </>
  );
}
function NearbyOffers({
  ref,
  place,
  nearby,
  now,
  add,
}: {
  ref: Ref<HTMLElement>;
  place: Place;
  nearby: Nearby[];
  now: number;
  add: (addition: Addition) => void;
}) {
  const [all, showAll] = useState(false);
  return (
    <section
      ref={ref}
      tabIndex={-1}
      className="offer-detail nearby-offers"
      aria-label={"Offers near " + place.name}
    >
      <h3>Nearby offers{nearby.length > 0 && " (" + nearby.length + ")"}</h3>
      <small>
        {nearby.length
          ? "Straight-line distances"
          : "No current offers within " + nearbyKm + " km."}
      </small>
      {(all ? nearby : nearby.slice(0, 3)).map((n) => (
        <Deal key={n.offer.id} h={n.offer} now={now} distance={distanceLabel(n)} add={add} />
      ))}
      {!all && nearby.length > 3 && (
        <button type="button" onClick={() => showAll(true)}>
          Show all {nearby.length} offers
        </button>
      )}
    </section>
  );
}
const starterPhotos = new Map([
  ["sigiriya-sigiriya-rock-fortress", "/sigiriya.webp"],
  ["ella-nine-arch-bridge", "/map/ella-nine-arch-bridge.webp"],
  ["galle-galle-fort-lighthouse", "/map/galle-galle-fort-lighthouse.webp"],
  ["kandy-temple-of-the-sacred-tooth-relic", "/map/kandy-temple-of-the-sacred-tooth-relic.webp"],
  ["galle-unawatuna-beach", "/map/galle-unawatuna-beach.webp"],
  ["ella-ravana-falls-roadside-view", "/map/ella-ravana-falls-roadside-view.webp"],
  ["nuwara-eliya-gregory-lake", "/map/nuwara-eliya-gregory-lake.webp"],
  ["colombo-galle-face-green", "/map/colombo-galle-face-green.webp"],
  ["colombo-pettah-market", "/map/colombo-pettah-market.webp"],
  ["dambulla-dambulla-cave-temple", "/map/dambulla-dambulla-cave-temple.webp"],
  ["anuradhapura-ruwanwelisaya", "/map/anuradhapura-ruwanwelisaya.webp"],
  ["kandy-peradeniya-botanical-gardens", "/map/kandy-peradeniya-botanical-gardens.webp"],
  ["kegalle-pinnawala-open-zoo", "/map/kegalle-pinnawala-open-zoo.webp"],
  ["ella-little-adam-s-peak", "/map/ella-little-adam-s-peak.webp"],
]);

function Photo({ place }: { place: Place }) {
  // Locally compressed WebP photos are served through the preview gate.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={place.name}
      loading="lazy"
      src={
        place.photo
          ? "/api/places?photo=" + encodeURIComponent(place.id) + "&v=" + place.revision
          : starterPhotos.get(place.id)
      }
    />
  );
}
