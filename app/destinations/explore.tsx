"use client";
import dynamic from "next/dynamic";
import { useState, useMemo, useRef, useEffect } from "react";
import type { Place } from "./place";
import "./places.css";
const PlaceMap = dynamic(() => import("./map"), {
  ssr: false,
  loading: () => <div className="place-map">Loading map…</div>,
});
export default function Explore({ items }: { items: Place[] }) {
  const [query, search] = useState(""),
    [district, area] = useState(""),
    [category, kind] = useState(""),
    [active, choose] = useState("");
  const shown = useMemo(
    () =>
      items.filter(
        (p) =>
          (!district || p.district === district) &&
          (!category || p.category === category) &&
          [p.name, p.district, p.town, p.category]
            .join(" ")
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
      ),
    [items, query, district, category],
  );
  const layout = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) layout.current?.scrollIntoView({ block: "nearest" });
  }, [active]);
  const selected = shown.find((p) => p.id === active);
  return (
    <main className="destinations">
      <h1>Explore Sri Lanka</h1>
      <p>Discover places to visit. Select a pin or a place to see details and get directions.</p>
      <div className="place-tools">
        <input
          type="search"
          aria-label="Search destinations"
          placeholder="Search places, towns or districts"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            choose("");
          }}
        />
        <select
          aria-label="District"
          value={district}
          onChange={(e) => {
            area(e.target.value);
            choose("");
          }}
        >
          <option value="">All districts</option>
          {[...new Set(items.map((p) => p.district))].sort().map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => {
            kind(e.target.value);
            choose("");
          }}
        >
          <option value="">All categories</option>
          {[...new Set(items.map((p) => p.category))].sort().map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        {(district || category || query) && (
          <button
            onClick={() => {
              area("");
              kind("");
              search("");
              choose("");
            }}
          >
            Reset
          </button>
        )}
      </div>
      <div className="place-layout" ref={layout}>
        <PlaceMap items={shown} active={active} choose={choose} />
        <div className="place-side" key={active}>
          {selected ? (
            <div className="place-detail">
              <button onClick={() => choose("")}>← Back to {shown.length} places</button>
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
            </div>
          ) : (
            <>
              <h2 aria-live="polite">
                {shown.length} {shown.length === 1 ? "place" : "places"}
              </h2>
              {!shown.length && <p>No places found. Try another search or district.</p>}
              {shown.map((p) => (
                <button className="place-item" key={p.id} onClick={() => choose(p.id)}>
                  <b aria-hidden="true" />
                  <span>
                    {p.name}
                    <small>
                      {p.town} · {p.category}
                    </small>
                  </span>
                  {p.photo ? <Photo place={p} /> : <span aria-hidden="true">›</span>}
                </button>
              ))}
            </>
          )}
        </div>
      </div>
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
