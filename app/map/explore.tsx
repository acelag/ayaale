"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { Place } from "./place";
import "./places.css";
const PlaceMap = dynamic(() => import("./map"), {
  ssr: false,
  loading: () => <div className="place-map">Loading map…</div>,
});
export default function Explore({ items }: { items: Place[] }) {
  const [active, choose] = useState("");
  const selected = items.find((place) => place.id === active);
  return (
    <main
      className="destinations"
      aria-label="Interactive map of Sri Lanka"
      onKeyDown={(event) => {
        if (event.key === "Escape") choose("");
      }}
    >
      <PlaceMap items={items} active={active} choose={choose}>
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
