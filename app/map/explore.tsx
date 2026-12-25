"use client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useOffers } from "../use-offers";
import { kinds, price, unit, money, validity, offerPath } from "../card";
import { offerPins } from "./offer-pins";
import type { Place } from "./place";
import "./places.css";
const PlaceMap = dynamic(() => import("./map"), {
  ssr: false,
  loading: () => <div className="place-map">Loading map…</div>,
});
export default function Explore({ items }: { items: Place[] }) {
  const [active, choose] = useState("");
  const [mode, setMode] = useState<"Offers" | "Places" | (typeof kinds)[number]>("Offers");
  const { hotels, now, error } = useOffers();
  const expired = hotels?.filter((h) => h.expires <= now).length ?? 0;
  const live = useMemo(() => {
    const current = [...(hotels ?? [])].sort((a, b) => a.expires - b.expires).slice(expired);
    // The cheapest town anchors each zoom cluster, so its price is the group minimum.
    return offerPins(current.filter((h) => mode === "Offers" || (h.kind ?? "Stays") === mode)).sort(
      (a, b) => price(a.deals[0]) - price(b.deals[0]),
    );
  }, [hotels, expired, mode]);
  const pins = mode === "Places" ? items : live;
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
        {(["Offers", ...kinds, "Places"] as const).map((m) => (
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
      {mode !== "Places" && (error || !live.length) && (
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
            {(selected.photo || starterPhotos.has(selected.id)) && <Photo place={selected} />}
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
