"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import L from "leaflet";
import { inBounds, type Place } from "./place";
type Pin = Pick<Place, "name" | "id" | "lat" | "lng"> &
  Partial<Pick<Place, "photo" | "revision">> & { label?: string };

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

function markerChip(pin: Pin) {
  const chip = document.createElement("span");
  if (pin.label) {
    chip.className = "price-chip";
    chip.textContent = pin.label;
    return chip;
  }
  chip.className = "map-chip";
  chip.textContent = pin.name;
  const src = pin.photo
    ? "/api/places?photo=" +
      encodeURIComponent(pin.id) +
      "&v=" +
      encodeURIComponent(pin.revision ?? "")
    : starterPhotos.get(pin.id);
  if (src) {
    const image = new Image();
    image.alt = "";
    image.loading = "lazy";
    image.onerror = () => {
      chip.classList.remove("with-photo");
      chip.textContent = pin.name;
    };
    chip.classList.add("with-photo");
    chip.replaceChildren(image);
    image.src = src;
  }
  return chip;
}
export default function PlaceMap({
  items,
  active,
  choose,
  drop,
  fitKey,
  children,
}: {
  fitKey?: string;
  children?: React.ReactNode;
  items: Pin[];
  active?: string;
  choose?: (id: string) => void;
  drop?: (lat: number, lng: number) => void;
}) {
  const [content] = useState(() => document.createElement("div"));
  const overview = useRef<string | undefined>(undefined);
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const editing = Boolean(drop);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const m = L.map(box.current!, { scrollWheelZoom: !editing, minZoom: 6, maxZoom: 18 }).setView(
      [7.75, 80.7],
      7,
    );
    map.current = m;
    overview.current = undefined;
    if (!editing)
      m.attributionControl.addAttribution(
        '<a href="/licenses/map-photos.html" target="_blank" rel="noopener noreferrer">Photo credits</a>',
      );
    let loaded = false;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    })
      .on("tileload", () => {
        loaded = true;
        setOffline(false);
      })
      .on("tileerror", () => {
        if (!loaded) setOffline(true);
      })
      .addTo(m);
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(box.current!);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
    };
  }, [editing]);
  useEffect(() => {
    const m = map.current!;
    const layer = L.layerGroup().addTo(m);
    const picked = items.find((p) => p.id === active);
    function draw() {
      layer.clearLayers();
      const groups: { p: Pin; size: number; point: L.Point }[] = [];
      items.forEach((p) => {
        const point = m.latLngToLayerPoint([p.lat, p.lng]);

        const near = groups.find(
          (g) =>
            Boolean(g.p.label) === Boolean(p.label) &&
            Math.abs(g.point.x - point.x) < 100 &&
            Math.abs(g.point.y - point.y) < 52,
        );
        if (near && m.getZoom() < 18 && near.p !== picked && p !== picked) near.size++;
        else groups.push({ p, size: 1, point });
      });
      groups.forEach(({ p, size }) => {
        const title = size > 1 ? p.name + " · Zoom in to explore nearby places" : p.name;
        const marker = L.marker([p.lat, p.lng], {
          title,
          alt: title,
          zIndexOffset: p === picked ? 1000 : 0,
          icon: L.divIcon({
            className:
              (editing ? "place-pin" : p.label ? "photo-marker offer-marker" : "photo-marker") +
              (size > 1 ? " grouped" : "") +
              (p === picked ? " picked" : ""),
            html: editing ? false : markerChip(p),
            iconSize: editing ? [32, 40] : [96, p.label ? 40 : 54],
            iconAnchor: editing ? [16, 40] : p.label ? [48, 0] : [48, 54],
          }),
        }).addTo(layer);
        marker.getElement()?.setAttribute("aria-label", title);
        const label = document.createElement("span");
        label.textContent = title;
        if (p !== picked)
          marker.bindTooltip(label, {
            direction: "top",
            offset: [0, p.label ? 0 : editing ? -40 : -54],
          });
        if (size > 1)
          marker.on("click", () => m.setView([p.lat, p.lng], Math.min(18, m.getZoom() + 2)));
        else if (choose) marker.on("click", () => choose(p.id));
      });
    }
    if (overview.current !== fitKey && items.length && !drop && !picked) {
      overview.current = fitKey;
      m.fitBounds(
        items.map((p) => [p.lat, p.lng] as L.LatLngTuple),
        { paddingTopLeft: [58, 116], paddingBottomRight: [58, 70], maxZoom: 13, animate: false },
      );
    } else if (drop && items.length) m.panTo([items[0].lat, items[0].lng], { animate: false });
    let popup: L.Popup | undefined;
    let resize: ResizeObserver | undefined;
    const dismiss = () => choose?.("");
    if (picked && choose) {
      popup = L.popup({
        className: "pin-detail",
        closeButton: false,
        offset: [0, picked.label ? 0 : -52],
        maxWidth: 340,
        autoPanPaddingTopLeft: [14, 80],
        autoPanPaddingBottomRight: [14, 22],
      })
        .setLatLng([picked.lat, picked.lng])
        .setContent(content)
        .openOn(m);
      popup.on("remove", dismiss);
      resize = new ResizeObserver(() => popup?.update());
      resize.observe(content);
    }
    function place(ev: L.LeafletMouseEvent) {
      const { lat, lng } = ev.latlng;
      if (inBounds(lat, lng)) drop?.(+lat.toFixed(6), +lng.toFixed(6));
    }
    draw();
    m.on("zoomend", draw);
    if (drop) m.on("click", place);
    return () => {
      resize?.disconnect();
      popup?.off("remove", dismiss);
      popup?.remove();
      m.off("zoomend", draw);
      m.off("click", place);
      layer.remove();
    };
  }, [items, active, choose, drop, content, editing, fitKey]);
  return (
    <div className="place-map-wrap">
      <div ref={box} className="place-map" aria-label="Map of Sri Lanka" />
      {children && createPortal(children, content)}
      {offline && <p role="status">Map tiles unavailable. Check your connection and reload.</p>}
    </div>
  );
}
