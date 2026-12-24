"use client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useOffers } from "../use-offers";
import { price, unit, money, validity, offerPath } from "../card";
import { offerPins } from "./offer-pins";
import type { Place } from "./place";
import "./places.css";
const PlaceMap = dynamic(() => import("./map"), {
  ssr: false,
  loading: () => <div className="place-map">Loading map…</div>,
});
export default function Explore({ items }: { items: Place[] }) {
  const [active, choose] = useState("");
  const [mode, setMode] = useState<"All" | "Places" | "Offers">("All");
  const { hotels, now, error } = useOffers();
  const markers = useMemo(() => offerPins(hotels ?? []), [hotels]);
  const expired = hotels?.filter((h) => h.expires <= now).length ?? 0;
  const live = useMemo(() => {
    if (!expired) return markers;
    const sorted = [...(hotels ?? [])].sort((a, b) => a.expires - b.expires);
    return offerPins(sorted.slice(expired));
  }, [hotels, markers, expired]);
  const pins = useMemo(
    () => (mode === "Places" ? items : mode === "Offers" ? live : [...items, ...live]),
    [items, live, mode],
  );
  const group = live.find((g) => g.id === active);
  const selected = items.find((place) => place.id === active);
  return (
    <main
      className="destinations"
      aria-label="Interactive map of Sri Lanka"
      onKeyDown={(event) => {
        if (event.key === "Escape") choose("");
      }}
    >
      <div className="map-modes" role="group" aria-label="Show on map">
        {(["All", "Places", "Offers"] as const).map((m) => (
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
      {mode !== "Places" && (error || (mode === "Offers" && !live.length)) && (
        <p className="map-message" role="status">
          {error || (hotels ? "No active offers to map" : "Loading offers…")}
        </p>
      )}
      <PlaceMap
        fitKey={mode + (mode !== "Places" && hotels ? "-ready" : "")}
        items={pins}
        active={active}
        choose={choose}
      >
        {group && (
          <aside className="place-detail offer-detail" aria-label={group.name}>
            <button type="button" onClick={() => choose("")}>
              Close ×
            </button>
            <h2>{group.area}</h2>
            <small>Approximate area · Confirm the venue with the hotel</small>
            {group.deals.map((h) => (
              <Link key={h.id} href={offerPath(h)} prefetch={false}>
                <span
                  className="deal-thumb"
                  style={{ backgroundImage: "url(" + JSON.stringify(h.image) + ")" }}
                />
                <span>
                  {h.kind ?? "Stays"}
                  {h.sample ? " · Sample" : ""} · {h.city}
                  <strong>{h.name}</strong>
                  <b>
                    LKR {money(price(h))} / {unit(h)} · {h.discount}% off
                  </b>
                  <time>{validity(h.expires, now)}</time>
                </span>
              </Link>
            ))}
          </aside>
        )}
        {selected && (
          <aside className="place-detail" key={selected.id} aria-label={selected.name}>
            <button type="button" onClick={() => choose("")}>
              Close ×
            </button>
            {selected.photo && <Photo place={selected} />}
            <small>
              {selected.category} · {selected.district} District
            </small>
            <h2>{selected.name}</h2>
            <strong>{selected.town}</strong>
            <p>{selected.description}</p>
            <a
              target="_blank"
              rel="noreferrer"
              href={`https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}`}
            >
              Get directions ↗
            </a>
            <small>Map pins are approximate. Check local access before visiting.</small>
          </aside>
        )}
      </PlaceMap>
    </main>
  );
}
function Photo({ place }: { place: Place }) {
  // Locally compressed WebP photos are served through the preview gate.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={place.name}
      loading="lazy"
      src={"/api/places?photo=" + encodeURIComponent(place.id) + "&v=" + place.revision}
    />
  );
}
