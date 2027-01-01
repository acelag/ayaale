"use client";
import "./location-map.css";

import { useEffect, useRef, useState } from "react";
import { wheelZoom } from "./wheel-zoom";

export default function LocationMap({
  lat,
  lng,
  exact,
  city,
  onPick,
}: {
  lat: number;
  lng: number;
  exact: boolean;
  city: string;
  onPick?: (coordinates: string) => void;
}) {
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = box.current!;
    let disposed = false;
    let map: import("leaflet").Map | undefined;
    let stopWheel: (() => void) | undefined;
    const observer = new ResizeObserver(() => {
      if (map && el.clientWidth) map.invalidateSize({ pan: true, animate: false });
    });
    import("leaflet")
      .then(({ default: L }) => {
        if (disposed) return;
        const centre: [number, number] = [lat, lng];
        map = L.map(el, {
          minZoom: 6,
          maxZoom: 18,
          dragging: !!pick.current || !L.Browser.mobile,
        }).setView(centre, exact ? 16 : !city ? 7 : 13);
        stopWheel = wheelZoom(map);
        if (pick.current) {
          map.on("click", ({ latlng }) =>
            pick.current?.(latlng.lat.toFixed(6) + ", " + latlng.lng.toFixed(6)),
          );
          el.style.cursor = "crosshair";
        }
        observer.observe(el);
        let loaded = false;
        map.on("movestart", () => {
          if (!disposed) setFailed(false);
        });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
          .on("tileload", () => {
            loaded = true;
            if (!disposed) setFailed(false);
          })
          .on("load", () => {
            if (!disposed) setFailed(!loaded);
          })
          .addTo(map);
        if (exact)
          L.marker(centre, {
            icon: L.icon({
              iconUrl: "/destination-pin.svg",
              iconSize: [34, 42],
              iconAnchor: [17, 42],
            }),
            alt: "Venue location",
          }).addTo(map);
        else if (city && !pick.current)
          L.circle(centre, {
            radius: 900,
            color: "#14624f",
            weight: 2,
            fillOpacity: 0.14,
            interactive: false,
          }).addTo(map);
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      observer.disconnect();
      stopWheel?.();
      map?.remove();
    };
  }, [lat, lng, exact, city]);
  return (
    <div
      className="venue-map"
      role="region"
      aria-label={
        onPick
          ? "Select venue location"
          : exact
            ? "Venue location in " + city
            : "Approximate area in " + city
      }
    >
      <div ref={box} className="venue-tiles" />
      {failed && <div className="venue-unavailable">Map unavailable.</div>}
    </div>
  );
}
