"use client";
import { useEffect, useRef, useState, useMemo } from "react";
import L from "leaflet";
import { routeStops, validPoint, type Point, type Stop } from "./route-points";
import { display, shift, type Trip } from "./model";
import FlightTimes, { airportCode, HotelTimes } from "./flight-times";

type Props = {
  trip: Trip;
  initialDay?: number;
  open?: boolean;
  onToggle?: (value: boolean) => void;
  onHomePin: (p: Point) => void;
  onPin: (id: string, field: Stop["field"], point: Point) => void;
};
const cache = new Map<string, { name: string; point: Point }[]>();
let nextSearch = 0;
export default function RouteMap({ trip, onPin, onHomePin, initialDay = -1, open, onToggle }: Props) {
  const [localOpen, setLocalOpen] = useState(() => !window.matchMedia?.("(max-width: 900px)").matches);
  const expanded = open ?? localOpen;
  const [day, setDay] = useState(initialDay);
  const [chosen, choose] = useState<Stop>();
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [results, setResults] = useState<{ name: string; point: Point }[]>([]);
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef<L.Marker[]>([]);
  const search = useRef<AbortController | null>(null);
  const flights = useMemo(
    () =>
      trip.items
        .filter((i) => i.type === "Flight")
        .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)),
    [trip.items],
  );
  const hotels = useMemo(() => trip.items
    .filter((i) => i.type === "Stay")
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)), [trip.items]);
  const focus = day >= 366 ? hotels[day - 366] : flights[-day - 3];
  const transfer = day === -2 && !!trip.home && !!flights.length;
  const selectedDay = day >= 0 && day < trip.days ? day : -1;
  const stops = useMemo(() => {
    if (focus) return routeStops([focus], -1);
    if (transfer) return routeStops([{ ...flights[0], to: "" }], -1, trip.home);
    if(selectedDay<0) return Array.from({length:trip.days},(_,d)=>routeStops(trip.items,d,trip.home)).flat()
    return routeStops(trip.items, selectedDay, trip.home);
  }, [focus, transfer, flights, trip.home, trip.items, trip.days, selectedDay]);
  const known = stops.flatMap((s) => (s.point ? [s.point] : []));
  function fit() {
    if (!map.current) return;
    if (known.length)
      map.current.fitBounds(known, {
        padding: focus || transfer ? [56, 58] : [30, 30],
        maxZoom: 13,
        animate: false,
      });
    else map.current.setView([12, 93], 2);
  }
  function cancel() {
    search.current?.abort();
    choose(undefined);
    setMessage("");
    setResults([]);
  }
  useEffect(() => {
    if (!container.current || !expanded) return;
    const el = container.current;
    const m = L.map(el, { scrollWheelZoom: false, zoomSnap: 0.5, attributionControl: true });
    map.current = m;
    m.attributionControl.setPrefix(false);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    })
      .on("tileerror", () => setFailed(true))
      .on("tileload", () => setFailed(false))
      .addTo(m);
    const observer = new ResizeObserver(() => {
      if (el.clientWidth && el.clientHeight) m.invalidateSize({ animate: false });
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
      search.current?.abort();
    };
  }, [expanded]);
  useEffect(() => {
    const m = map.current;
    if (!m || !expanded) return;
    const group = L.layerGroup().addTo(m);
    const bounds = L.latLngBounds([]);
    markers.current = [];
    const grouped = new Map<string, { point: Point; indices: number[] }>();
    stops.forEach((s, i) => {
      if (!s.point) return;
      const prev = stops[i - 1]?.point;
      if (prev && (prev[0]!==s.point[0]||prev[1]!==s.point[1]))
        L.polyline([prev, s.point], {
          color: s.flight ? "#8b4409" : "#075f51",
          weight: 3,
          dashArray: s.flight ? "7 6" : undefined,
          interactive: false,
        }).addTo(group);
      bounds.extend(s.point);
      const key = s.point.join(",");
      const row = grouped.get(key) ?? { point: s.point, indices: [] as number[] };
      row.indices.push(i);
      grouped.set(key, row);
    });
    grouped.forEach(({ point, indices }) => {
      const title = indices
        .map((i) => {
          const stop = stops[i],
            start = stop.field === "from";
          const date = shift(
            trip.start,
            stop.home && trip.home?.previous ? -1 : start ? stop.item.day : stop.item.until,
          );
          return (
            i +
            1 +
            ". " +
            (stop.boundary ? stop.boundary+" · " : "") +
            (stop.item.type === "Stay" ? stop.item.title + " · " : "") +
            stop.name +
            " · " +
            display(date) +
            " " +
            (start ? stop.item.time : stop.item.end)
          );
        })
        .join("\n");
      const label = document.createElement("div");
      label.textContent = title;
      label.style.whiteSpace = "pre-line";
      const marker = L.marker(point, {
        title,
        icon: L.divIcon({
          className: "route-pin",
          html: String(indices[0] + 1),
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
      })
        .bindPopup(label, { maxHeight: 145 })
        .addTo(group);
      const stop = stops[indices[0]];
      if (focus || transfer) {
        const badge = document.createElement("b");
        const time = stop.field === "from" ? stop.item.time : stop.item.end;
        badge.textContent = focus?.type === "Stay"
          ? `Check-in ${focus.time} · Check-out ${focus.end || "—"}`
          :
          (stop.home
            ? "Home"
            : airportCode(stop.name) || (stop.field === "from" ? "Depart" : "Arrive")) +
          " " +
          time;
        marker.bindTooltip(badge, {
          permanent: true,
          direction: indices[0] === 0 ? "bottom" : "top",
          offset: [0, indices[0] === 0 ? 13 : -13],
        });
      }
      indices.forEach((i) => {
        markers.current[i] = marker;
      });
    });
    if (bounds.isValid())
      m.fitBounds(bounds, {
        padding: focus || transfer ? [56, 58] : [30, 30],
        maxZoom: 13,
        animate: false,
      });
    else m.setView([12, 93], 2);
    return () => {
      group.remove();
    };
  }, [expanded, stops, focus, transfer, trip.start, trip.home]);
  useEffect(() => {
    const m = map.current;
    if (!chosen || !m) return;
    const pin = (e: L.LeafletMouseEvent) => {
      const point: Point = [e.latlng.lat, e.latlng.wrap().lng];
      if (chosen.home) onHomePin(point);
      else onPin(chosen.item.id, chosen.field, point);
      cancel();
    };
    m.on("click", pin);
    return () => {
      m.off("click", pin);
    };
  }, [chosen, onPin, onHomePin]);
  async function find(stop: Stop) {
    if (Date.now() < nextSearch) {
      setMessage("Wait a moment before another search.");
      return;
    }
    nextSearch = Date.now() + 1200;
    const controller = new AbortController();
    search.current = controller;
    setMessage("Searching…");
    setResults([]);
    try {
      let matches = cache.get(stop.name);
      if (!matches) {
        const url = new URL("https://nominatim.openstreetmap.org/search");
        url.search = new URLSearchParams({ q: stop.name, format: "jsonv2", limit: "4" }).toString();
        const response = await fetch(url, { referrerPolicy: "origin", signal: controller.signal });
        if (!response.ok) throw Error();
        const data: { display_name: string; lat: string; lon: string }[] = await response.json();
        matches = data
          .map((r) => ({ name: r.display_name, point: [Number(r.lat), Number(r.lon)] as Point }))
          .filter((r) => validPoint(r.point));
        cache.set(stop.name, matches);
      }
      if (!controller.signal.aborted) {
        setResults(matches);
        setMessage(matches.length ? "Choose a match" : "No matches. Tap the map to place the pin.");
      }
    } catch {
      if (!controller.signal.aborted)
        setMessage("Search unavailable. Tap the map to place the pin.");
    }
  }
  return (
    <section className="route-panel">
      <div className="section-top">
        <h2>Trip route</h2>
        <button
          aria-expanded={expanded}
          aria-controls="trip-map-body"
          onClick={() => {
            cancel();
            setLocalOpen(!expanded);
            onToggle?.(!expanded);
          }}
        >
          {expanded ? "Hide map" : "Show map"}
        </button>
      </div>
      {expanded && (
        <div id="trip-map-body">
          <div className="route-controls">
            <select
              aria-label="Map day, flight or hotel"
              value={focus || transfer ? day : selectedDay}
              onChange={(e) => {
                cancel();
                setDay(+e.target.value);
              }}
            >
              <option value={-1}>Entire trip</option>
              {trip.home && flights.length > 0 && (
                <option value={-2}>Home → {airportCode(flights[0].from) || flights[0].from}</option>
              )}
              {flights.map((f, i) => (
                <option key={f.id} value={-3 - i}>
                  Flight {i + 1} · {airportCode(f.from) || f.from} → {airportCode(f.to) || f.to}
                </option>
              ))}
              {hotels.map((hotel, i) => (
                <option key={hotel.id} value={366 + i}>Hotel · {hotel.title}</option>
              ))}
              {Array.from({ length: trip.days }, (_, i) => (
                <option key={i} value={i}>
                  Day {i + 1}
                </option>
              ))}
            </select>
            <button onClick={fit}>Fit route</button>
          </div>
          {focus?.type === "Stay" ? (
            <div><strong>{focus.title}</strong><HotelTimes item={focus} start={trip.start} /></div>
          ) : focus && <FlightTimes item={focus} start={trip.start} />}
          <div
            className={"route-canvas" + (chosen ? " placing" : "")}
            style={{ minHeight: 310 }}
            aria-label="Interactive itinerary map"
            ref={container}
          />
          {failed && <small>Some map tiles could not load. Check your connection.</small>}
          <div className="route-legend">
            <span>Travel</span>
            <span>Flight</span>
            {known.length}/{stops.length} mapped
          </div>
          {chosen && (
            <div className="pin-editor">
              <b>{chosen.name}</b>
              <p>
                {chosen.home
                  ? "Tap the map to set your home pin."
                  : "Tap the map to place this pin or search for this name with OpenStreetMap."}
              </p>
              <div className="route-controls">
                {!chosen.home && <button onClick={() => find(chosen)}>Search place</button>}
                <button onClick={cancel}>Cancel</button>
              </div>
              <div role="status">{message}</div>
              {results.map((r, i) => (
                <button
                  key={i}
                  onClick={() => {
                    onPin(chosen.item.id, chosen.field, r.point);
                    cancel();
                  }}
                >
                  {r.name}
                </button>
              ))}
            </div>
          )}
          <div className="route-list">
            {stops.map((s, i) => (
              <div key={s.home ? "home-start" : JSON.stringify([s.item.id,s.field,s.boundary,s.item.day])}>
                <button
                  onClick={() => {
                    cancel();
                    if (s.point) {
                      map.current?.setView(s.point, 13);
                      markers.current[i]?.openPopup();
                    } else choose(s);
                  }}
                >
                  <span>{i + 1}</span>
                  {s.boundary && s.boundary+" · "}
                  {s.item.type === "Stay" ? s.item.title + " · " + s.name : s.name}
                  {(s.home || s.item.type === "Flight") &&
                    " · " + (s.field === "from" ? s.item.time : s.item.end)}
                </button>
                <button
                  aria-label={"Set pin for " + s.name}
                  onClick={() => {
                    cancel();
                    choose(s);
                  }}
                >
                  {s.point ? "Move pin" : "Set pin"}
                </button>
              </div>
            ))}
          </div>
          <p>
            {stops.length
              ? "Stops connect in itinerary order. Lines are approximate."
              : "Add locations to your plans to see them here."}
          </p>
        </div>
      )}
    </section>
  );
}
