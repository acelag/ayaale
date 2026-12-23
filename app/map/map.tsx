"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import L from "leaflet";
import { inBounds, type Place } from "./place";
type Pin = Pick<Place, "name" | "id" | "lat" | "lng">;
export default function PlaceMap({
  items,
  active,
  choose,
  drop,
  children,
}: {
  children?: React.ReactNode;
  items: Pin[];
  active?: string;
  choose?: (id: string) => void;
  drop?: (lat: number, lng: number) => void;
}) {
  const [content] = useState(() => document.createElement("div"));
  const overview = useRef(false);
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
    overview.current = false;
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
        const near = groups.find((g) => g.point.distanceTo(point) < 38);
        if (near && m.getZoom() < 18 && near.p !== picked && p !== picked) near.size++;
        else groups.push({ p, size: 1, point });
      });
      groups.forEach(({ p, size }) => {
        const title = size > 1 ? "Zoom in to explore nearby places" : p.name;
        const marker = L.marker([p.lat, p.lng], {
          title,
          alt: title,
          zIndexOffset: p === picked ? 1000 : 0,
          icon: L.divIcon({
            className: "place-pin" + (size > 1 ? " grouped" : "") + (p === picked ? " picked" : ""),
            html: false,
            iconSize: [32, 40],
            iconAnchor: [16, 40],
          }),
        }).addTo(layer);
        marker.getElement()?.setAttribute("aria-label", title);
        const label = document.createElement("span");
        label.textContent = title;
        if (p !== picked) marker.bindTooltip(label, { direction: "top", offset: [0, -40] });
        if (size > 1)
          marker.on("click", () => m.setView([p.lat, p.lng], Math.min(18, m.getZoom() + 2)));
        else if (choose) marker.on("click", () => choose(p.id));
      });
    }
    if (!overview.current && items.length && !drop) {
      overview.current = true;
      m.fitBounds(
        items.map((p) => [p.lat, p.lng] as L.LatLngTuple),
        { padding: [36, 36], maxZoom: 13, animate: false },
      );
    } else if (drop && items.length) m.panTo([items[0].lat, items[0].lng], { animate: false });
    let popup: L.Popup | undefined;
    let resize: ResizeObserver | undefined;
    const dismiss = () => choose?.("");
    if (picked && choose) {
      popup = L.popup({
        className: "pin-detail",
        closeButton: false,
        offset: [0, -38],
        maxWidth: 340,
        autoPanPadding: [14, 14],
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
  }, [items, active, choose, drop, content]);
  return (
    <div className="place-map-wrap">
      <div ref={box} className="place-map" aria-label="Map of Sri Lanka" />
      {children && createPortal(children, content)}
      {offline && <p role="status">Map tiles unavailable. Check your connection and reload.</p>}
    </div>
  );
}
