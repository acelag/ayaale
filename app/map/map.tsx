"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import L from "leaflet";
import { inBounds, type Place } from "./place";
type Pin = Pick<Place, "name" | "id" | "lat" | "lng"> &
  Partial<Pick<Place, "photo" | "revision">> & { label?: string; deals?: unknown[] };

function markerChip(pin: Pin, count: number) {
  const chip = document.createElement("span");
  if (pin.label) {
    chip.className = "price-chip";
    if (count > 1) {
      const badge = document.createElement("b");
      badge.textContent = count + " offers";
      chip.append(badge);
    }
    chip.append(count > 1 ? "From " + pin.label.replace("Rs. ", "Rs.") : pin.label);
  } else {
    chip.className = "map-chip";
    chip.textContent = count > 1 ? String(count) : "●";
  }
  return chip;
}
export default function PlaceMap({
  items,
  active,
  choose,
  drop,
  fitKey,
  focus,
  children,
}: {
  focus?: { lat: number; lng: number; zoom: number };
  fitKey?: string;
  children?: React.ReactNode;
  items: Pin[];
  active?: string;
  choose?: (id: string) => void;
  drop?: (lat: number, lng: number) => void;
}) {
  const [content] = useState(() => document.createElement("div"));
  const overview = useRef<string | undefined>(undefined);
  const focused = useRef<typeof focus>(undefined);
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
    // A rebuilt map has to move to the search result again.
    focused.current = undefined;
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
    if (!focus || focused.current === focus) return;
    focused.current = focus;
    // Stay on the search result instead of fitting every pin again.
    overview.current = fitKey;
    map.current!.setView([focus.lat, focus.lng], focus.zoom, { animate: false });
  }, [focus, fitKey]);
  useEffect(() => {
    const m = map.current!;
    const layer = L.layerGroup().addTo(m);
    const picked = items.find((p) => p.id === active);
    function draw() {
      layer.clearLayers();
      const groups: { p: Pin; size: number; count: number; point: L.Point }[] = [];
      items.forEach((p) => {
        const count = p.deals?.length ?? 1;
        const point = m.latLngToLayerPoint([p.lat, p.lng]);

        const near = groups.find(
          (g) =>
            Boolean(g.p.label) === Boolean(p.label) &&
            Math.abs(g.point.x - point.x) < (p.label ? 102 : 42) &&
            Math.abs(g.point.y - point.y) < (p.label ? 58 : 46),
        );
        if (near && m.getZoom() < 18 && near.p !== picked && p !== picked) {
          near.size++;
          near.count += count;
        } else groups.push({ p, size: 1, count, point });
      });
      groups.forEach(({ p, size, count }) => {
        const title =
          size > 1
            ? (p.label ? count + " offers from " + p.label : count + " places") + " · Zoom in"
            : p.name;
        const marker = L.marker([p.lat, p.lng], {
          title,
          alt: title,
          zIndexOffset: p === picked ? 1000 : 0,
          icon: L.divIcon({
            className:
              (editing ? "place-pin" : p.label ? "photo-marker offer-marker" : "photo-marker") +
              (p === picked ? " picked" : ""),
            html: editing ? false : markerChip(p, count),
            iconSize: editing ? [32, 40] : p.label ? [100, 56] : [36, 38],
            iconAnchor: editing ? [16, 40] : p.label ? [50, 0] : [18, 38],
          }),
        }).addTo(layer);
        marker.getElement()?.setAttribute("aria-label", title);
        const label = document.createElement("span");
        label.textContent = title;
        if (p !== picked)
          marker.bindTooltip(label, {
            direction: "top",
            offset: [0, p.label ? 0 : editing ? -40 : -38],
          });
        if (size > 1)
          marker.on("click", () => m.setView([p.lat, p.lng], Math.min(18, m.getZoom() + 2)));
        else if (choose) marker.on("click", () => choose(p.id));
      });
    }
    // Offers that finish loading after a search must not move the map away.
    if (focused.current && overview.current + "-ready" === fitKey) overview.current = fitKey;
    if (overview.current !== fitKey && items.length && !drop && !picked) {
      overview.current = fitKey;
      m.fitBounds(
        fitKey?.startsWith("Offers")
          ? [
              [5.91, 79.65],
              [9.84, 81.9],
            ]
          : items.map((p) => [p.lat, p.lng] as L.LatLngTuple),
        { paddingTopLeft: [70, 110], paddingBottomRight: [70, 82], maxZoom: 13, animate: false },
      );
    } else if (drop && items.length) m.panTo([items[0].lat, items[0].lng], { animate: false });
    let popup: L.Popup | undefined;
    let resize: ResizeObserver | undefined;
    const dismiss = () => choose?.("");
    if (picked && choose) {
      popup = L.popup({
        className: "pin-detail",
        closeButton: false,
        offset: [0, picked.label ? 0 : -38],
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
      // A viewport change can move a fixed-width card beyond the map edge.
      resize.observe(m.getContainer());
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
